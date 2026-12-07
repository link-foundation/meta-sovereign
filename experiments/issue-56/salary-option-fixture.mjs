export const salaryOptionConfig = {
  enabled: true,
  approved: true,
  defaultCurrency: 'USD',
  currencies: [{ code: 'USD', keywords: ['USD'], net: 6000, gross: 7100 }],
};
export const salaryBothQuestion =
  'What salary in USD net and gross do you expect?';
export const salaryBothChoices = ['USD 5000–8000', 'USD 8001–10000'];
export const salaryGapChoices = ['USD 0–5000', 'USD 6500–8000'];
export const salaryAlternativeChoice = 'USD 5000 or 8000';
export const salaryInclusiveChoice = 'USD 6000 or more';
export const salaryCapChoice = 'No more than USD 5000';
export const salaryFloorChoice = 'No less than USD 6000';
export const salaryPairedChoice = 'At least USD 6000 and at most USD 8000';
export const salaryIncompleteChoice =
  'At least USD 6000 and up to an agreed maximum';

export const salaryOptionHtml = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Salary range review</title>
<style>body{font:16px system-ui;max-width:640px;margin:24px}fieldset,label,select{display:block;margin:16px 0}select{max-width:100%}</style>
<form action="/submit" method="post"><h1>Salary range review</h1>
<fieldset><legend>Salary floor and ceiling</legend>
<label>What salary in USD net do you expect?<select name="pairedBounds"><option value="">Choose a range</option><option value="paired">${salaryPairedChoice}</option></select></label>
<label>What salary in USD net do you expect?<select name="incompleteBounds"><option value="">Choose a range</option><option value="incomplete">${salaryIncompleteChoice}</option></select></label></fieldset>
<label>${salaryBothQuestion}<select name="both"><option value="">Choose a range</option>${salaryBothChoices.map((label, i) => `<option value="${i}">${label}</option>`).join('')}</select></label>
<label>${salaryBothQuestion}<select name="ambiguous"><option value="">Choose a range</option><option value="ambiguous">${salaryAlternativeChoice}</option></select></label>
<label>What salary in USD net do you expect?<select name="inclusive"><option value="">Choose a range</option><option value="floor">${salaryInclusiveChoice}</option></select></label>
<label>What salary in USD net do you expect?<select name="qualifiedBound"><option value="">Choose a range</option><option value="cap">${salaryCapChoice}</option><option value="floor">${salaryFloorChoice}</option></select></label>
<label>What salary in USD net do you expect?<select name="qualifiedInterval"><option value="">Choose a range</option><option value="interval">Under USD 5000–8000</option></select></label>
<label>Какую зарплату в USD после вычета налогов вы ожидаете?<select name="localizedCeiling"><option value="">Choose a range</option><option value="ceiling">Не более 8000 USD</option></select></label>
<label>What salary in USD net do you expect?<select name="suffixedCeiling"><option value="">Choose a range</option><option value="ceiling">USD 8000 or less</option><option value="fixed">USD 6500</option></select></label>
<label>What salary in USD net do you expect?<select name="suffixedInterval"><option value="">Choose a range</option><option value="interval">USD 5000–8000 or less</option></select></label>
<label>Какую зарплату в USD до вычета налогов вы ожидаете?<select name="taxBasis"><option value="">Choose an amount</option><option value="fixed">USD 8000 до вычета налогов</option><option value="target">USD 7100 до вычета налогов</option></select></label>
<label>What salary in USD net do you expect?<select name="negative"><option value="">Choose an amount</option><option value="minus">USD −6000</option></select></label>
<fieldset><legend>What salary in USD net do you expect?</legend>${salaryGapChoices.map((label, i) => `<label><input type="radio" name="nearest" value="${i}">${label}</label>`).join('')}</fieldset>
<fieldset><legend>${savedBaselineQuestion}</legend>${savedBaselineOptions.map((label, i) => `<label><input type="radio" name="savedBaseline" value="${i}">${label}</label>`).join('')}</fieldset>
<label>Owner comment<input name="owner" value="Keep my explanation"></label>
<button type="submit">Submit</button></form>
<script>globalThis.events=[];for(const name of ['input','change','click','submit'])document.addEventListener(name,e=>events.push(name));</script>`;
import {
  savedBaselineQuestion,
  savedBaselineOptions,
} from './salary-saved-baseline-fixture.mjs';
