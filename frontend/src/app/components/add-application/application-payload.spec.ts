import { toApplicationPayload } from './application-payload';

describe('toApplicationPayload', () => {
  const blankApplicant = () => ({
    first_name: 'Ada', last_name: 'Lovelace', middle_name: '',
    address: { street: '1 Test St', city: 'Toronto', province: 'ON', postal_code: 'M5V 2T6' },
    ft_employment: {
      company_name: '', position: '', length_of_service: 0, gross_income: 0,
      company_address: { street: '', city: '', province: '', postal_code: '' }, company_phone: ''
    },
    vehicle1: { year: '', make: '', model: '' },
    vehicle2: { year: '', make: '', model: '' },
  });

  const form = (overrides: Record<string, any> = {}) => ({
    amount: 15000, security: 'Vehicle', status: 'APPLIED', notes: '', reason: '',
    main_applicant: blankApplicant(), co_applicant: blankApplicant(), hasCoApplicant: false,
    ft_income: 4000, pt_income: 0, child_tax: 0, govt_support: 0, pension: 0,
    utilities: 100, property_taxes: 50, child_support: 0, groceries: 400,
    car_insurence: 0, car_payment: 0, phone_bill: 0, internet: 0,
    loan: [],
    ...overrides,
  });

  it('moves income, expenses and loans under main_applicant with the API field names', () => {
    const p = toApplicationPayload(form({ loan: [{ financial_institution: 'RBC', monthly_pymnt: 250 }] }));
    expect(p['main_applicant'].monthly_income.ft_income).toBe(4000);
    expect(p['main_applicant'].monthly_expenses.property_taxs).toBe(50);
    expect(p['main_applicant'].loan).toEqual([{ financial_institution: 'RBC', monthly_pymnt: 250 }]);
    expect(p['ft_income']).toBeUndefined();
    expect(p['loan']).toBeUndefined();
  });

  it('leaves out blank employment and vehicle sections', () => {
    const p = toApplicationPayload(form());
    expect(p['main_applicant'].ft_employment).toBeUndefined();
    expect(p['main_applicant'].vehicle1).toBeUndefined();
    expect(p['main_applicant'].address.postal_code).toBe('M5V 2T6');
  });

  it('keeps a vehicle the user filled in', () => {
    const applicant = { ...blankApplicant(), vehicle1: { year: 2020, make: 'Honda', model: 'Civic' } };
    const p = toApplicationPayload(form({ main_applicant: applicant }));
    expect(p['main_applicant'].vehicle1).toEqual({ year: 2020, make: 'Honda', model: 'Civic' });
  });

  it('sends the co-applicant only when the toggle is on', () => {
    expect(toApplicationPayload(form())['co_applicant']).toBeUndefined();
    expect(toApplicationPayload(form({ hasCoApplicant: true }))['co_applicant'].first_name).toBe('Ada');
  });

  it('sends the date of birth as the date picked, without a timezone shift', () => {
    const applicant = { ...blankApplicant(), date_of_birth: new Date(1990, 0, 15) };
    expect(toApplicationPayload(form({ main_applicant: applicant }))['main_applicant'].date_of_birth).toBe('1990-01-15');
  });
});
