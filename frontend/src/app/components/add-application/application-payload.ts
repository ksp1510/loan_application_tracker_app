/**
 * Turns the add-application form's value into the shape the API expects.
 *
 * The form keeps income, expenses and existing loans at the top level, but the API
 * (and the details page) read them from `main_applicant`. Optional sections the user
 * left blank (employment, vehicles) are left out, since the API rejects blank values
 * such as an empty postal code or vehicle year. The date of birth is sent as a plain date.
 */
const OPTIONAL_SECTIONS = ['ft_employment', 'vehicle1', 'vehicle2'];

const INCOME_FIELDS = ['ft_income', 'pt_income', 'child_tax', 'govt_support', 'pension'];

// form field -> API field (the API spells property taxes "property_taxs")
const EXPENSE_FIELDS: Record<string, string> = {
  utilities: 'utilities',
  property_taxes: 'property_taxs',
  child_support: 'child_support',
  groceries: 'groceries',
  car_insurence: 'car_insurence',
  car_payment: 'car_payment',
  phone_bill: 'phone_bill',
  internet: 'internet',
};

type Json = Record<string, any>;

/** True when every text field in the section is blank (numbers default to 0, so they don't count). */
function isBlank(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (typeof value === 'number') return true;
  if (typeof value === 'object') return Object.values(value as Json).every(isBlank);
  return false;
}

/** A date picked in the form, as YYYY-MM-DD in the user's own timezone (not shifted to UTC). */
function toDateOnly(value: unknown): unknown {
  if (!(value instanceof Date) || isNaN(value.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

function cleanApplicant(applicant: Json): Json {
  const result: Json = { ...applicant, date_of_birth: toDateOnly(applicant['date_of_birth']) };
  for (const section of OPTIONAL_SECTIONS) {
    if (section in result && isBlank(result[section])) delete result[section];
  }
  return result;
}

const toNumber = (v: unknown): number => Number(v) || 0;

export function toApplicationPayload(form: Json): Json {
  const payload: Json = {
    amount: form['amount'],
    security: form['security'],
    status: form['status'],
    notes: form['notes'] || null,
    reason: form['reason'] || null,
  };

  const main = cleanApplicant(form['main_applicant'] ?? {});
  main['monthly_income'] = Object.fromEntries(INCOME_FIELDS.map(f => [f, toNumber(form[f])]));
  main['monthly_expenses'] = Object.fromEntries(
    Object.entries(EXPENSE_FIELDS).map(([formField, apiField]) => [apiField, toNumber(form[formField])])
  );
  main['loan'] = (form['loan'] ?? []).filter((l: Json) => !isBlank(l['financial_institution']));
  payload['main_applicant'] = main;

  if (form['hasCoApplicant'] && form['co_applicant']) {
    payload['co_applicant'] = cleanApplicant(form['co_applicant']);
  }
  return payload;
}
