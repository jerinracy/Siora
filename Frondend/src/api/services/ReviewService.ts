import { ID } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapReview, mapReviewPayload } from '../mappers'

export interface Review {
  id: ID
  name: string
  rating: number
  title: string
  review: string
  image?: string
  date: string
}

export interface ReviewPayload {
  rating: number
  title: string
  review: string
  image?: string
}

export const ReviewService = {
  getByProduct: async (productId: ID): Promise<Review[]> => {
    const { data } = await api.get(endpoints.productReviews(productId))
    return (data ?? []).map(mapReview)
  },
  create: async (productId: ID, payload: ReviewPayload): Promise<Review> => {
    const { data } = await api.post(
      endpoints.productReviews(productId),
      mapReviewPayload(payload),
    )
    return mapReview(data)
  },
}