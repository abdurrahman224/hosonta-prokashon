import AuthorCtaSection from './AuthorCtaSection'
import AboutPreviewSection from './AboutPreviewSection'
import AchievementsSection from './AchievementsSection'
import AuthorSection from './AuthorSection'
import BestSellerSection from './BestSellerSection'
import CategorySection from './CategorySection'
import HeroSection from './HeroSection'
import NovelSection from './NovelSection'
import PoetrySection from './PoetrySection'
import StatisticsSection from './StatisticsSection'
import TestimonialsSection from './TestimonialsSection'
import CustomHomeSections from './CustomHomeSections'
import PackageSection from './PackageSection'
import SisterConcernsPage from './SisterConcernsPage'
import PartnersPage from './PartnersPage'

function Home() {
  return (
    <>
      <HeroSection />
      <CategorySection />
      <BestSellerSection />
      <PackageSection />
      <AuthorSection />
      <CustomHomeSections />
      {/* <NovelSection /> */}
      {/* <PoetrySection /> */}
      <SisterConcernsPage />
      <AuthorCtaSection />
      <TestimonialsSection />
      <PartnersPage />
      <AchievementsSection />
      <AboutPreviewSection />
      <StatisticsSection />

    </>
  );
}

export default Home
