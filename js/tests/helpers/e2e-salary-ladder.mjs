import assert from 'node:assert/strict';
import { salaryLadderBrowserFixture } from '../../../experiments/issue-56/salary-ladder-browser-fixture.mjs';
import { verifySalaryLadderPage } from '../../../experiments/issue-56/salary-ladder-page.mjs';

const searchPages = (records) =>
  records
    .flatMap((record) => record.navigation)
    .map((url) => new URL(url))
    .filter((url) => url.pathname === '/search/vacancy')
    .map(({ searchParams }) => ({
      page: searchParams.get('page') ?? '0',
      salary: searchParams.get('salary'),
    }));

export const verifySalaryLadder = async (browser) => {
  const f = await salaryLadderBrowserFixture(browser);
  try {
    const result = await verifySalaryLadderPage({
      page: f.page,
      base: f.base,
      before: process.env.SALARY_LADDER_BEFORE === '1',
      screenshots: process.env.APPLICATION_SCREENSHOTS,
    });
    assert.deepEqual(searchPages(f.records), [
      { page: '0', salary: '450000' },
      { page: '1', salary: '450000' },
      { page: '0', salary: '400000' },
    ]);
    assert.equal(f.records.length, 6, 'Reload must not replay discovery');
    assert.equal(
      (await f.store.query((row) => row.id.startsWith('assignment-vacancy:')))
        .length,
      3,
      'Salary exclusions retain the selected full vacancy in the corpus'
    );
    assert(f.records.every((row) => row.closed && row.clicks === 0));
    assert.deepEqual(f.errors, []);
    console.log(
      JSON.stringify({
        ...result,
        providerClicks: 0,
        resourcesClosed: true,
        recoveryReplayed: false,
      })
    );
  } catch (error) {
    console.error(
      '[salary-ladder-fixture]',
      JSON.stringify({ searchPages: searchPages(f.records) })
    );
    throw error;
  } finally {
    await f.close();
  }
};
