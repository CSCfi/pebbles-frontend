import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { ENVIRONMENT_SPECIFIC_INTERCEPTORS } from '../../../../environments/environment';
import { MaterialModule } from '../../../material.module';
import { ServiceAnnouncement } from '../../../models/service-announcement';
import { ServiceAnnouncementService } from '../../../services/service-announcement.service';
import { ServiceAnnouncementComponent } from './service-announcement.component';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

const KEY = ServiceAnnouncementService.DISMISSED_STORAGE_KEY;

const ANNOUNCEMENT: ServiceAnnouncement = {
  id: 'sa-1',
  subject: 'Scheduled maintenance',
  content: 'Content',
  level: 2,
  targets: 'catalog, my-workspaces',
  is_enabled: true,
  is_public: false,
  is_dismissible: true,
  created_at: '2026-11-01T09:00:00Z',
  updated_at: '2026-11-01T09:00:00Z',
};

describe('ServiceAnnouncementComponent', () => {
  let component: ServiceAnnouncementComponent;
  let fixture: ComponentFixture<ServiceAnnouncementComponent>;
  let element: HTMLElement;

  beforeEach(waitForAsync(() => {
    localStorage.removeItem(KEY);
    TestBed.configureTestingModule({
      declarations: [ServiceAnnouncementComponent],
      imports: [
        RouterModule.forRoot([]),
        MaterialModule,
      ],
      providers: [
        provideHttpClient(withInterceptors(ENVIRONMENT_SPECIFIC_INTERCEPTORS)),
        provideHttpClientTesting(),
      ]
    })
      .compileComponents();
  }));

  beforeEach(() => {
    spyOn(TestBed.inject(ServiceAnnouncementService), 'getServiceAnnouncements')
      .and.returnValue([ANNOUNCEMENT]);
    fixture = TestBed.createComponent(ServiceAnnouncementComponent);
    component = fixture.componentInstance;
    component.context = {identifier: 'catalog'};
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem(KEY);
  });

  function dismissButton(): HTMLButtonElement | null {
    return element.querySelector('.service-announcement-dismiss');
  }

  function restoreTabs(): NodeListOf<HTMLButtonElement> {
    return element.querySelectorAll('.service-announcement-fab');
  }

  it('should create announcement', () => {
    expect(component).toBeTruthy();
  });

  it('should show the dismiss button for a dismissible announcement', () => {
    expect(element.querySelectorAll('.service-announcement-item').length).toBe(1);
    expect(dismissButton()).not.toBeNull();
  });

  it('should hide the announcement and show a restore tab after dismissing', () => {
    dismissButton().click();
    fixture.detectChanges();

    expect(element.querySelector('.service-announcement-item')).toBeNull();
    expect(restoreTabs().length).toBe(1);
  });

  it('should link the restore tab to the announcement subject', () => {
    dismissButton().click();
    fixture.detectChanges();

    const describedBy = restoreTabs()[0].getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(element.querySelector(`#${describedBy}`).textContent).toBe('Scheduled maintenance');
  });

  it('should not allow dismissing when isDismissible is false', () => {
    dismissButton().click();
    component.isDismissible = false;
    fixture.detectChanges();

    // Shown again even though it was dismissed earlier
    expect(element.querySelectorAll('.service-announcement-item').length).toBe(1);
    expect(dismissButton()).toBeNull();
    expect(restoreTabs().length).toBe(0);
  });
});
