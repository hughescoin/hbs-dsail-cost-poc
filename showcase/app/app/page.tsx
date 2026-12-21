import { BreakdownSection } from "@/components/report/breakdown-section"
import { Hero } from "@/components/report/hero"
import { MethodSection } from "@/components/report/method-section"
import { PassesSection } from "@/components/report/passes-section"
import { SectionNav } from "@/components/report/section-nav"
import { SiteFooter } from "@/components/report/site-footer"
import { SiteHeader } from "@/components/report/site-header"
import { StudentRunsSection } from "@/components/report/student-runs-section"
import { TestRunsSection } from "@/components/report/test-runs-section"
import { TokensSection } from "@/components/report/tokens-section"

export default function Page() {
  return (
    <>
      <SiteHeader />
      <SectionNav />
      <main>
        <Hero />
        <PassesSection />
        <BreakdownSection />
        <TestRunsSection />
        <StudentRunsSection />
        <TokensSection />
        <MethodSection />
      </main>
      <SiteFooter />
    </>
  )
}
