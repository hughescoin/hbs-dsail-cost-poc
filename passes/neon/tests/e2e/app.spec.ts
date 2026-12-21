import { expect, test } from '@playwright/test';

test.describe('MarketLedger E2E (Deterministic Stubbed Mode)', () => {
  test('full 6-day simulation, results ledger/charts, transcripts ZOPA, workbench v2 diff, themes, mobile, and 402 screen', async ({
    page,
    request,
  }) => {
    // 1. Health check confirms stub mode & isolated file store
    const healthRes = await request.get('/api/health');
    expect(healthRes.ok()).toBeTruthy();
    const health = await healthRes.json();
    expect(health.stubMode).toBe(true);
    expect(health.storage).toBe('file');
    expect(health.model).toBe('google/gemini-4-neon');

    // 2. Empty state renders & start Run #1 (v1) via UI
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: /MarketLedger/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Run First Simulation/i }),
    ).toBeVisible();

    await page.getByRole('button', { name: /Run First Simulation/i }).click();

    // Wait for Run #1 to finish all 6 days via Workflow 5 Local World
    await expect(
      page.getByRole('button', { name: /Full Results/i }),
    ).toBeVisible({ timeout: 90_000 });

    // 3. Results & Story tab: verify 6-day ledger table + Chart/Table toggle + Chronicle
    await page.getByRole('tab', { name: /Results & Story/i }).click();
    await expect(
      page.getByRole('heading', { name: /6-Day Financial & Operational Results Table/i }),
    ).toBeVisible();
    await expect(page.getByText('D1 · Monday')).toBeVisible();
    await expect(page.getByText('D6 · Saturday')).toBeVisible();
    await expect(page.getByText('6-Day Total')).toBeVisible();

    // Toggle first chart to Table view and back
    const firstTableBtn = page.getByRole('button', { name: /^Table$/i }).first();
    await firstTableBtn.click();
    await expect(page.getByRole('button', { name: /^Chart$/i }).first()).toBeVisible();
    await page.getByRole('button', { name: /^Chart$/i }).first().click();

    // Switch Market Chronicle to Day 4
    await page.getByRole('tab', { name: /Day 4/i }).click();
    await expect(page.getByText(/Thursday — Rival Midweek Promo Push/i)).toBeVisible();

    // 4. Transcripts Explorer: filter & ZOPA bar
    await page.getByRole('tab', { name: /Transcripts/i }).click();
    await expect(page.getByText(/Showing 60 negotiations/i)).toBeVisible();
    await page.getByRole('button', { name: /^D2$/ }).click();
    await expect(page.getByText(/Showing 10 negotiations/i)).toBeVisible();
    await expect(page.getByText(/Zone of Possible Agreement \(ZOPA\)/i)).toBeVisible();

    // Toggle Show Agent Reasoning
    await page.getByRole('button', { name: /Show Agent Reasoning/i }).click();
    await expect(page.getByText(/Private reasoning:/i).first()).toBeVisible();

    // 5. Workbench: edit instructions -> Save & Run v2 -> Compare Run 1 vs Run 2 with inline diff
    await page.getByRole('tab', { name: /Workbench/i }).click();
    const pricingEditor = page.getByLabel(/Seller Pricing Agent Instructions/i);
    await pricingEditor.fill(
      'Scale hot prep tightly to weather forecasts (Newsvendor discipline) and apply surge premiums on busy days.',
    );
    await page
      .getByLabel(/Hypothesis \/ What Changed/i)
      .fill('Test Newsvendor rainy prep reduction and peak surge pricing.');
    await page.getByRole('button', { name: /Save & Run v2/i }).click();

    // Navigates straight to Live Theater and completes Run #2
    await expect(
      page.getByRole('button', { name: /Full Results/i }),
    ).toBeVisible({ timeout: 90_000 });

    await page.getByRole('tab', { name: /Workbench/i }).click();
    await expect(
      page.getByRole('heading', { name: /Instruction Diff/i }),
    ).toBeVisible();
    await expect(
      page.getByText(/Scale hot prep tightly to weather forecasts/i).first(),
    ).toBeVisible();

    // 6. How It Works tab
    await page.getByRole('tab', { name: /How It Works/i }).click();
    await expect(
      page.getByRole('heading', { name: /Information Asymmetry Across Agents/i }),
    ).toBeVisible();
    await expect(page.getByText('google/gemini-4-neon')).toBeVisible();

    // 7. Dark mode & Light mode switching
    await page.getByRole('button', { name: /Switch to dark theme/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: /Switch to light theme/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // 8. Phone width (375px) zero horizontal overflow check across views
    await page.setViewportSize({ width: 375, height: 812 });
    for (const tabName of [
      /Live Theater/i,
      /Results & Story/i,
      /Transcripts/i,
      /Workbench/i,
      /How It Works/i,
    ]) {
      await page.getByRole('tab', { name: tabName }).click();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(2);
    }

    // 9. HTTP 402 Budget Reached flow
    await page.setViewportSize({ width: 1280, height: 900 });
    const budgetRunRes = await request.post('/api/runs', {
      data: {
        instructionVersionId: 'v2',
        mode: 'full',
        stubScenario: 'budget_reached',
      },
    });
    expect(budgetRunRes.status()).toBe(202);
    const budgetJson = await budgetRunRes.json();
    const budgetRunId = budgetJson.run.id as string;

    await page.goto(`/?run=${encodeURIComponent(budgetRunId)}&tab=theater`);
    await expect(page.getByTestId('budget-reached-screen')).toBeVisible({
      timeout: 30_000,
    });
    await expect(
      page.getByRole('heading', { name: /Market Credit Limit Reached/i }),
    ).toBeVisible();
    await expect(
      page
        .getByTestId('budget-reached-screen')
        .getByText('quota_for_entity_exceeded', { exact: true }),
    ).toBeVisible();
  });
});
