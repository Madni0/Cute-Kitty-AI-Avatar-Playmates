import { Header, Footer } from '@/components/layout';
import {
  HeroSection,
  HowItWorksSection,
  FeaturesSection,
  SubscriptionPreviewSection,
  FAQSection,
  CTASection,
} from '@/components/landing';
import { CharacterGrid } from '@/components/characters';
import { OFFICIAL_CHARACTERS } from '@/config/characters';

export default function HomePage() {
  return (
    <>
      <Header />
      <main>
        <HeroSection />

        <section id="characters">
          <CharacterGrid
            characters={OFFICIAL_CHARACTERS}
            title="Meet Your AI Companions"
            subtitle="Choose from a diverse cast of unique AI personalities — each with their own look, voice, and charm."
          />
        </section>

        <HowItWorksSection />
        <FeaturesSection />
        <SubscriptionPreviewSection />
        <FAQSection />
        <CTASection />
      </main>
      <Footer />
    </>
  );
}
