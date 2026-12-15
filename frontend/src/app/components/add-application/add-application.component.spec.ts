import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { AddApplicationComponent } from './add-application.component';

describe('AddApplicationComponent', () => {
  let component: AddApplicationComponent;
  let fixture: ComponentFixture<AddApplicationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddApplicationComponent, NoopAnimationsModule],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddApplicationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function fillMainApplicant(): void {
    component.applicationForm.patchValue({
      amount: 15000,
      security: 'Vehicle',
      main_applicant: {
        first_name: 'Ada', last_name: 'Lovelace', date_of_birth: new Date(1990, 0, 15),
        SIN: '046-454-286', email: 'ada@example.com', cell_phone: '(416) 555-0199',
        marital_status: 'Single', status_in_canada: 'Canadian Citizen',
        address: { street: '1 Test St', city: 'Toronto', province: 'ON', postal_code: 'M5V 2T6' },
        rent: 1200, duration_at_address: 24
      }
    });
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('can be submitted without a co-applicant', () => {
    fillMainApplicant();
    expect(component.applicationForm.valid).toBeTrue();
  });

  it('requires the co-applicant fields only while the toggle is on', () => {
    fillMainApplicant();
    component.applicationForm.get('hasCoApplicant')!.setValue(true);
    expect(component.applicationForm.valid).toBeFalse();

    component.applicationForm.get('hasCoApplicant')!.setValue(false);
    expect(component.applicationForm.valid).toBeTrue();
  });
});
