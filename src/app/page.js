'use client'

import { useState } from 'react'
import UnifiedHeader from '@/components/common/UnifiedHeader'
import Hero from '@/components/Landing/NewLanding/Hero'
import Audience from '@/components/Landing/NewLanding/Audience'
import Problems from '@/components/Landing/NewLanding/Problems'
import Timeline from '@/components/Landing/NewLanding/Timeline'
import Features from '@/components/Landing/NewLanding/Features'
import Screenshots from '@/components/Landing/NewLanding/Screenshots'
import Privacy from '@/components/Landing/NewLanding/Privacy'
import SocialProof from '@/components/Landing/NewLanding/SocialProof'
import Differentiation from '@/components/Landing/NewLanding/Differentiation'
import WhyCtrlDesk from '@/components/Landing/NewLanding/WhyCtrlDesk'
import Testimonials from '@/components/Landing/NewLanding/Testimonials'
import Pricing from '@/components/Landing/NewLanding/Pricing'
import FAQ from '@/components/Landing/NewLanding/FAQ'
import CTA from '@/components/Landing/NewLanding/CTA'
import Footer from '@/components/common/Footer'
import DemoRequestModal from '@/components/Landing/DemoRequestModal'

export default function Home() {
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false)

  const handleDemoRequest = () => {
    setIsDemoModalOpen(true)
  }

  const handleCloseDemoModal = () => {
    setIsDemoModalOpen(false)
  }

  return (
    <main className="min-h-screen bg-white">
      <UnifiedHeader variant="landing" />
      <Hero onDemoRequest={handleDemoRequest} />
      <Audience />
      <Problems />
      <Timeline />
      <Features />
      <Screenshots />
      <Privacy />
      <SocialProof />
      <Differentiation />
      <WhyCtrlDesk />
      <Testimonials />
      <Pricing />
      <FAQ />
      <CTA />
      <Footer onDemoRequest={handleDemoRequest} />
      {isDemoModalOpen && <DemoRequestModal onClose={handleCloseDemoModal} />}
    </main>
  )
}
