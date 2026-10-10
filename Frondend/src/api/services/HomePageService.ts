import { HomePageContent } from '../../types/models'
import { api } from '../axios'
import { endpoints } from '../endpoints'
import { mapHomePage, mapHomePagePayload } from '../mappers'

export const HomePageService = {
  get: async (): Promise<HomePageContent> => {
    const { data } = await api.get(endpoints.homepage)
    return mapHomePage(data)
  },
  update: async (payload: HomePageContent): Promise<HomePageContent> => {
    const { data } = await api.put(endpoints.homepage, mapHomePagePayload(payload))
    return mapHomePage(data)
  },
}
