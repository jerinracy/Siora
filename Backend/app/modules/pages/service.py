import logging
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.pages.models import ContactInquiry, Page
from app.modules.pages.schemas import ContactInquiryCreate, PageCreate, PageUpdate
from app.utils.html_sanitize import sanitize_html
from app.utils.slugify import slugify

logger = logging.getLogger("siora")


def get_page_by_slug(db: Session, slug: str, public_only: bool = True) -> Page:
    stmt = select(Page).where(Page.slug == slug)
    if public_only:
        stmt = stmt.where(Page.is_published.is_(True))
    page = db.scalar(stmt)
    if not page:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Page '{slug}' not found",
        )
    return page


def get_page_by_id(db: Session, page_id: int) -> Page:
    page = db.get(Page, page_id)
    if not page:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Page with ID {page_id} not found",
        )
    return page


def list_published_pages(db: Session) -> list[Page]:
    return list(
        db.scalars(
            select(Page).where(Page.is_published.is_(True)).order_by(Page.title)
        )
    )


def list_all_pages(db: Session) -> list[Page]:
    return list(db.scalars(select(Page).order_by(Page.created_at.desc())))


def create_page(db: Session, data: PageCreate) -> Page:
    raw_slug = data.slug.strip() if data.slug else slugify(data.title)
    clean_slug = slugify(raw_slug)

    existing = db.scalar(select(Page).where(Page.slug == clean_slug))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A page with slug '{clean_slug}' already exists",
        )

    content = sanitize_html(data.content) or ""

    page = Page(
        title=data.title.strip(),
        slug=clean_slug,
        content=content,
        meta_description=data.meta_description.strip() if data.meta_description else None,
        is_published=data.is_published,
    )
    db.add(page)
    db.commit()
    db.refresh(page)
    return page


def update_page(db: Session, page_id: int, data: PageUpdate) -> Page:
    page = get_page_by_id(db, page_id)

    if data.title is not None:
        page.title = data.title.strip()

    if data.slug is not None:
        new_slug = slugify(data.slug.strip())
        if new_slug != page.slug:
            existing = db.scalar(
                select(Page).where(Page.slug == new_slug, Page.id != page.id)
            )
            if existing:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"A page with slug '{new_slug}' already exists",
                )
            page.slug = new_slug

    if data.content is not None:
        page.content = sanitize_html(data.content) or ""

    if data.meta_description is not None:
        page.meta_description = (
            data.meta_description.strip() if data.meta_description else None
        )

    if data.is_published is not None:
        page.is_published = data.is_published

    db.commit()
    db.refresh(page)
    return page


def delete_page(db: Session, page_id: int) -> None:
    page = get_page_by_id(db, page_id)
    db.delete(page)
    db.commit()


# ---------------------------------------------------------------------------
# Contact Inquiries Management
# ---------------------------------------------------------------------------


def create_contact_inquiry(db: Session, data: ContactInquiryCreate) -> ContactInquiry:
    inquiry = ContactInquiry(
        name=data.name.strip(),
        email=str(data.email).strip(),
        phone=data.phone.strip() if data.phone else None,
        subject=data.subject.strip(),
        order_id=data.order_id.strip() if data.order_id else None,
        message=data.message.strip(),
        is_read=False,
    )
    db.add(inquiry)
    db.commit()
    db.refresh(inquiry)

    # Trigger admin in-app notification
    try:
        from app.modules.notifications.service import create_notification

        create_notification(
            db,
            type="contact_inquiry",
            title=f"New Concierge Message: {inquiry.name}",
            message=f"{inquiry.subject} — {inquiry.message[:120]}...",
            severity="info",
            related_type="inquiry",
            related_id=str(inquiry.id),
            deduplication_key=f"inquiry:{inquiry.id}",
            metadata={
                "name": inquiry.name,
                "email": inquiry.email,
                "phone": inquiry.phone,
                "subject": inquiry.subject,
                "order_id": inquiry.order_id,
            },
            broadcast=True,
        )
        db.commit()
    except Exception as exc:
        logger.warning(f"Could not trigger inquiry notification: {exc}")

    return inquiry


def list_contact_inquiries(db: Session) -> list[ContactInquiry]:
    return list(
        db.scalars(
            select(ContactInquiry).order_by(ContactInquiry.created_at.desc())
        )
    )


def get_contact_inquiry(db: Session, inquiry_id: int) -> ContactInquiry:
    inquiry = db.get(ContactInquiry, inquiry_id)
    if not inquiry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Inquiry with ID {inquiry_id} not found",
        )
    return inquiry


def toggle_inquiry_read(
    db: Session, inquiry_id: int, is_read: bool | None = None
) -> ContactInquiry:
    inquiry = get_contact_inquiry(db, inquiry_id)
    inquiry.is_read = not inquiry.is_read if is_read is None else is_read
    db.commit()
    db.refresh(inquiry)
    return inquiry


def delete_contact_inquiry(db: Session, inquiry_id: int) -> None:
    inquiry = get_contact_inquiry(db, inquiry_id)
    db.delete(inquiry)
    db.commit()



# ---------------------------------------------------------------------------
# Default Luxury Copy Seed
# ---------------------------------------------------------------------------

DEFAULT_PAGES: list[dict[str, str]] = [
    {
        "slug": "about",
        "title": "About SIORA",
        "meta_description": "Discover the craftsmanship, heritage, and ethos behind the House of SIORA.",
        "content": """
<h2>The House of SIORA</h2>
<p>Founded on a devotion to exquisite perfumery, SIORA curates and presents the world's most distinguished olfactory creations. We believe fragrance is not merely an accessory, but an indelible signature of identity, mood, and elegance.</p>

<h3>Curated Excellence</h3>
<p>Each bottle within our atelier is hand-selected from heritage perfume houses and avant-garde artisanal perfumers across Paris, Grasse, Milan, and Dubai. Our collection honors timeless olfactory traditions while embracing visionary contemporary accords.</p>

<h3>Uncompromising Quality</h3>
<p>From pure Extrait de Parfum to radiant Eau de Toilette, every bottle is kept under strict temperature and humidity conditions to ensure the integrity of precious floral absolutes, rare ouds, and delicate top notes remains flawless from boutique to your vanity.</p>
""",
    },
    {
        "slug": "privacy-policy",
        "title": "Privacy Policy",
        "meta_description": "How SIORA protects and respects your personal privacy and payment information.",
        "content": """
<h2>Privacy Policy</h2>
<p>Last updated: October 2026</p>
<p>At SIORA, we respect your personal privacy and are committed to safeguarding the personal data you share with us. This policy details how your information is gathered, protected, and utilized.</p>

<h3>1. Information We Collect</h3>
<ul>
  <li><strong>Contact Details:</strong> Your name, phone number, email address, and delivery coordinates used exclusively for fulfilling fragrance orders.</li>
  <li><strong>Order History:</strong> Previous purchases, delivery addresses, and preferences stored securely to facilitate effortless reordering and customer support.</li>
  <li><strong>Device & Browsing Data:</strong> Anonymized interaction records used to enhance catalog navigation and site speed.</li>
</ul>

<h3>2. Payment Security</h3>
<p>SIORA never stores raw credit/debit card numbers or mobile banking PINs. All financial transactions are securely processed through encrypted, bank-grade payment gateways compliant with PCI-DSS standards.</p>

<h3>3. Data Protection Rights</h3>
<p>You maintain the right to access, review, modify, or request the deletion of your personal account records at any time by contacting our client care concierge.</p>
""",
    },
    {
        "slug": "terms",
        "title": "Terms & Conditions",
        "meta_description": "General terms and conditions governing purchases and use of SIORA services.",
        "content": """
<h2>Terms & Conditions</h2>
<p>Welcome to SIORA. By browsing our catalog, placing orders, or engaging with our digital atelier, you agree to comply with the terms set forth below.</p>

<h3>1. Orders & Pricing</h3>
<p>All fragrance offerings are subject to availability. Prices listed in Bangladeshi Taka (BDT) include applicable taxes. In the rare event of an unintentional typographical or inventory error, we reserve the right to cancel or adjust affected orders with immediate notification and full refund.</p>

<h3>2. Account Responsibility</h3>
<p>You are responsible for maintaining the confidentiality of your account credentials and for restricting access to your devices. All actions executed under your profile are deemed authorized by you.</p>

<h3>3. Intellectual Property</h3>
<p>All brand insignia, bottle photography, fragrance descriptions, and styling assets on this website are the proprietary property of SIORA or used under authorized partner licenses. Unauthorized reproduction is strictly prohibited.</p>
""",
    },
    {
        "slug": "refund-policy",
        "title": "Return & Refund Policy",
        "meta_description": "SIORA's return, replacement, and customer satisfaction guarantee.",
        "content": """
<h2>Return & Refund Policy</h2>
<p>At SIORA, client satisfaction is our foremost priority. Due to health and hygiene standards governing cosmetics and fine fragrances, specific guidelines apply to returns and exchanges.</p>

<h3>Eligibility for Return or Exchange</h3>
<ul>
  <li><strong>Defective or Damaged Goods:</strong> If your order arrives with broken glass, leaking atomizer, or visible shipping damage, report it within <strong>48 hours</strong> of delivery with clear photographic evidence.</li>
  <li><strong>Incorrect Item Delivered:</strong> If you received a fragrance differing from your order invoice, it will be exchanged immediately at zero additional delivery charge.</li>
  <li><strong>Unopened & Sealed:</strong> Unopened items in their original intact cellophane wrapping may be returned within <strong>7 calendar days</strong>. Bottles with broken cellophane or unsealed boxes cannot be accepted for refund.</li>
</ul>

<h3>Refund Processing</h3>
<p>Once your returned item is received and inspected at our central facility, refunds are credited back to your original payment method (bKash/Nagad/Bank Card) within <strong>5 to 7 business days</strong>.</p>
""",
    },
    {
        "slug": "shipping-policy",
        "title": "Shipping & Delivery Policy",
        "meta_description": "Delivery zones, timeframes, and shipping charge details across Bangladesh.",
        "content": """
<h2>Shipping & Delivery Policy</h2>
<p>Every SIORA fragrance is packaged with bespoke protective cushioning to ensure delicate glass bottles arrive safely and pristine.</p>

<h3>Delivery Zones & Schedules</h3>
<ul>
  <li><strong>Inside Dhaka Metro:</strong> 24 to 48 business hours. Delivered directly via express courier service.</li>
  <li><strong>Outside Dhaka (Nationwide):</strong> 2 to 4 business days. Delivered securely across all 64 districts in Bangladesh.</li>
</ul>

<h3>Delivery Charges</h3>
<p>Delivery charges are transparently quoted at checkout based on your district selection:</p>
<ul>
  <li>Inside Dhaka: <strong>৳60 BDT</strong></li>
  <li>Outside Dhaka: <strong>৳120 BDT</strong></li>
  <li><strong>Free Shipping:</strong> Available on eligible orders reaching our minimum order threshold.</li>
</ul>

<h3>Parcel Inspection</h3>
<p>We encourage customers to verify outer parcel packaging with the courier rider before confirming parcel receipt.</p>
""",
    },
    {
        "slug": "authenticity-guarantee",
        "title": "100% Authenticity Guarantee",
        "meta_description": "Our promise: 100% genuine imported fragrances directly sourced from authorized brand houses.",
        "content": """
<h2>Our Guarantee of Purity & Origin</h2>
<p>At SIORA, we hold a zero-tolerance policy against counterfeit, diluted, or grey-market perfumes. Every single flacon in our collection is <strong>100% genuine, authentic, and factory-sealed</strong>.</p>

<h3>Direct Authorized Sourcing</h3>
<p>We partner exclusively with authorized brand distributors, verified global fragrance houses, and official brand liaisons. Every batch carries traceable lot numbers verifiable against the manufacturer's official production runs.</p>

<h3>Batch Verification</h3>
<p>Customers are welcome to check the embossed or printed batch code on the base of their perfume box and bottle against global cosmetic verification databases (such as CheckFresh or CheckCosmetic).</p>

<h3>The SIORA Promise</h3>
<p>If any product purchased directly from SIORA is ever proven inauthentic by the brand house, we will honor an immediate <strong>100% money-back refund</strong>.</p>
""",
    },
    {
        "slug": "faq",
        "title": "Frequently Asked Questions",
        "meta_description": "Answers to common questions regarding ordering, payment, fragrance care, and shipping.",
        "content": """
<h2>Frequently Asked Questions</h2>

<h3>Ordering & Payment</h3>
<p><strong>What payment methods are supported?</strong><br>
We accept all major Visa and MasterCard credit/debit cards, bKash, Nagad, and Cash on Delivery (COD) across Bangladesh.</p>

<p><strong>Can I modify my order after placement?</strong><br>
If your order has not yet been dispatched from our fulfillment center, our client care concierge can assist in adjusting line items or delivery coordinates.</p>

<h3>Fragrance Advice & Care</h3>
<p><strong>What is the difference between EDT and EDP?</strong><br>
Eau de Toilette (EDT) typically contains 5% to 15% fragrance oils, offering a lighter projection ideal for daytime wear. Eau de Parfum (EDP) carries 15% to 20% concentration, providing deeper longevity and richness lasting 8 to 12 hours.</p>

<p><strong>How should I store my luxury perfume?</strong><br>
Store your perfume in a cool, dry setting away from direct sunlight, humidity, and heat to preserve delicate volatile top notes for years.</p>
""",
    },
    {
        "slug": "contact",
        "title": "Contact Us",
        "meta_description": "Reach our client care concierge for perfume inquiries, consultations, and support.",
        "content": """
<h2>Client Care Concierge</h2>
<p>Whether you require personalized fragrance recommendations, corporate gifting inquiries, or assistance with an existing order, our dedicated advisors are at your service.</p>

<h3>Atelier & Showroom</h3>
<p><strong>SIORA Luxury Fragrance Atelier</strong><br>
Gulshan Avenue, Block SE(C), Road 134<br>
Dhaka 1212, Bangladesh</p>

<h3>Direct Assistance</h3>
<ul>
  <li><strong>Concierge Hotline:</strong> +880 1700-000000</li>
  <li><strong>Customer Care Email:</strong> concierge@siora.com</li>
  <li><strong>Hours of Operation:</strong> Saturday to Thursday, 10:00 AM – 8:00 PM</li>
</ul>
""",
    },
]


def seed_default_pages(db: Session) -> None:
    """Ensure all standard policy and informational pages exist."""
    for item in DEFAULT_PAGES:
        existing = db.scalar(select(Page).where(Page.slug == item["slug"]))
        if not existing:
            page = Page(
                slug=item["slug"],
                title=item["title"],
                meta_description=item["meta_description"],
                content=item["content"].strip(),
                is_published=True,
            )
            db.add(page)
    db.commit()
