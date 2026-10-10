import logging

import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.principals import SuperAdminIdentity
from app.core.rate_limit import login_rate_limiter, register_rate_limiter
from app.core.security import decode_token
from app.modules.auth.schemas import (
    GoogleLoginRequest,
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    RefreshRequest,
    RegisterRequest,
    ResendVerificationRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserResponse,
    VerifyEmailRequest,
)
from app.modules.auth.service import (
    EmailNotVerifiedError,
    FORGOT_PASSWORD_MESSAGE,
    GOOGLE_LOGIN_FAILED,
    GoogleLoginError,
    REGISTER_SUCCESS_MESSAGE,
    RESEND_GENERIC_MESSAGE,
    VERIFY_GENERIC_ERROR,
    authenticate_google_user,
    authenticate_user,
    create_access_token,
    create_tokens,
    queue_verification_email,
    register_user,
    request_password_reset,
    reset_password_with_token,
    resend_verification_email,
    resolve_refresh_principal,
    verify_email_token,
)
from app.modules.users.models import User

logger = logging.getLogger("siora")

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


@router.post(
    "/register",
    response_model=MessageResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    data: RegisterRequest,
    db: Session = Depends(get_db),
    _: None = Depends(register_rate_limiter),  # noqa: B008
):
    try:
        user, raw_token = register_user(db, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )

    queue_verification_email(user.email, user.first_name, raw_token)
    return {"message": REGISTER_SUCCESS_MESSAGE}


@router.post("/verify-email", response_model=MessageResponse)
def verify_email(data: VerifyEmailRequest, db: Session = Depends(get_db)):
    try:
        verify_email_token(db, data.token)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=VERIFY_GENERIC_ERROR,
        )
    return {"message": "Account verification is success. Please Login."}


@router.post("/resend-verification", response_model=MessageResponse)
def resend_verification(
    data: ResendVerificationRequest,
    db: Session = Depends(get_db),
):
    try:
        resend_verification_email(db, data.email)
    except Exception:
        logger.exception("Failed to resend verification email")
    return {"message": RESEND_GENERIC_MESSAGE}


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(
    data: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    try:
        request_password_reset(db, data.email)
    except Exception:
        logger.exception("Failed to request password reset")
    return {"message": FORGOT_PASSWORD_MESSAGE}


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(
    data: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    try:
        reset_password_with_token(db, data.token, data.new_password)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=VERIFY_GENERIC_ERROR,
        )
    return {"message": "Password reset is successful. Please Login."}


@router.post("/login", response_model=TokenResponse)
def login(
    data: LoginRequest,
    db: Session = Depends(get_db),
    _: None = Depends(login_rate_limiter),  # noqa: B008
):
    try:
        user = authenticate_user(db, data)
    except EmailNotVerifiedError:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "EMAIL_NOT_VERIFIED",
                "message": "Please verify your email first",
            },
        )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return create_tokens(user)


@router.post("/google", response_model=TokenResponse)
def google_login(
    data: GoogleLoginRequest,
    db: Session = Depends(get_db),
    _: None = Depends(login_rate_limiter),  # noqa: B008
):
    try:
        user = authenticate_google_user(db, data)
    except GoogleLoginError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=GOOGLE_LOGIN_FAILED,
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=GOOGLE_LOGIN_FAILED,
            headers={"WWW-Authenticate": "Bearer"},
        )
    return create_tokens(user)


@router.get("/me", response_model=UserResponse)
def me(current_user: User | SuperAdminIdentity = Depends(get_current_user)):
    return current_user


@router.post("/refresh", response_model=TokenResponse)
def refresh(data: RefreshRequest, db: Session = Depends(get_db)):
    try:
        payload = decode_token(data.refresh_token)
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has expired",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    if payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token"
        )

    user_id = payload.get("sub")

    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token"
        )

    user = resolve_refresh_principal(db, user_id)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="User Not Found"
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="User account is inactive"
        )

    access_token = create_access_token(str(user.id), role=user.role)

    return {
        "access_token": access_token,
        "refresh_token": data.refresh_token,
        "token_type": "bearer",
    }


@router.post("/logout")
def logout(_current_user: User | SuperAdminIdentity = Depends(get_current_user)):
    return {"message": "Logged out successfully"}
