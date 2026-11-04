import type { HomePageContent } from '../types/models'

export const emptyHomePageContent: HomePageContent = {
  heroSlides: [],
  menSectionImage: '',
  womenSectionImage: '',
  footer: {
    brandTitle: 'SIORA Luxury Fragrances',
    description:
      'Curating the world’s most distinguished olfactory creations. Authentic, rare, and delivered with bespoke care across Bangladesh.',
    copyright: '© 2026 SIORA. All rights reserved.',
    socialLinks: [
      { id: '1', platform: 'Instagram', url: 'https://instagram.com', icon: 'instagram' },
      { id: '2', platform: 'Facebook', url: 'https://facebook.com', icon: 'facebook' },
      { id: '3', platform: 'YouTube', url: 'https://youtube.com', icon: 'youtube' },
    ],
    sections: [
      {
        id: 'sec-client-care',
        title: 'Client Assistance',
        links: [
          { id: 'link-contact', label: 'Contact Concierge', url: '/contact' },
          { id: 'link-shipping', label: 'Shipping & Delivery', url: '/shipping-policy' },
          { id: 'link-returns', label: 'Returns & Refunds', url: '/refund-policy' },
          { id: 'link-faq', label: 'Frequently Asked Questions', url: '/faq' },
        ],
      },
      {
        id: 'sec-house',
        title: 'The House of SIORA',
        links: [
          { id: 'link-about', label: 'About Our Atelier', url: '/about' },
          { id: 'link-authenticity', label: '100% Authenticity Guarantee', url: '/authenticity-guarantee' },
          { id: 'link-privacy', label: 'Privacy Policy', url: '/privacy-policy' },
          { id: 'link-terms', label: 'Terms & Conditions', url: '/terms' },
        ],
      },
    ],
  },
}
