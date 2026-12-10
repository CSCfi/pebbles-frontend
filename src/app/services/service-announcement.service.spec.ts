import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { buildConfiguration } from '../../environments/environment';
import { ServiceAnnouncement } from '../models/service-announcement';

import { ServiceAnnouncementService } from './service-announcement.service';

const KEY = ServiceAnnouncementService.DISMISSED_STORAGE_KEY;

function createAnnouncement(overrides: Partial<ServiceAnnouncement> = {}): ServiceAnnouncement {
  return {
    id: 'sa-1',
    subject: 'Subject',
    content: 'Content',
    level: 1,
    targets: 'catalog',
    is_enabled: true,
    is_public: false,
    is_dismissible: true,
    created_at: '2026-11-01T09:00:00Z',
    updated_at: '2026-11-01T09:00:00Z',
    ...overrides,
  };
}

function readStoredKeys(): string[] {
  return JSON.parse(localStorage.getItem(KEY) ?? '[]');
}

describe('ServiceAnnouncementService', () => {
  let service: ServiceAnnouncementService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    localStorage.removeItem(KEY);
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        // No mock interceptor, so each test can flush its own announcements
        provideHttpClient(),
        provideHttpClientTesting(),
      ]
    });
    service = TestBed.inject(ServiceAnnouncementService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.removeItem(KEY);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should dismiss an announcement and save it', () => {
    const item = createAnnouncement();
    service.dismiss(item);
    expect(service.isDismissed(item)).toBeTrue();
    expect(readStoredKeys()).toEqual(['sa-1:2026-11-01T09:00:00Z']);
  });

  it('should restore a dismissed announcement', () => {
    const item = createAnnouncement();
    service.dismiss(item);
    service.restore(item);
    expect(service.isDismissed(item)).toBeFalse();
    expect(readStoredKeys()).toEqual([]);
  });

  it('should not treat a non-dismissible announcement as dismissed', () => {
    const item = createAnnouncement({is_dismissible: false});
    service.dismiss(item);
    expect(service.isDismissed(item)).toBeFalse();
  });

  it('should show an announcement again after it is updated', () => {
    service.dismiss(createAnnouncement());
    const updated = createAnnouncement({updated_at: '2026-12-01T09:00:00Z'});
    expect(service.isDismissed(updated)).toBeFalse();
  });

  it('should keep keys saved by another tab', () => {
    // Written behind the service's back, as another tab would
    localStorage.setItem(KEY, JSON.stringify(['sa-other:2026-11-01T09:00:00Z']));
    service.dismiss(createAnnouncement());
    expect(readStoredKeys()).toEqual(jasmine.arrayWithExactContents([
      'sa-other:2026-11-01T09:00:00Z',
      'sa-1:2026-11-01T09:00:00Z',
    ]));
  });

  it('should prune keys of announcements that are gone after fetching', () => {
    const kept = createAnnouncement({id: 'sa-kept'});
    service.dismiss(kept);
    service.dismiss(createAnnouncement({id: 'sa-deleted'}));
    service.dismiss(createAnnouncement({id: 'sa-edited'}));

    service.fetchServiceAnnouncements().subscribe();
    httpTesting.expectOne(`${buildConfiguration.apiUrl}/service_announcements`).flush([
      kept,
      createAnnouncement({id: 'sa-edited', updated_at: '2026-12-01T09:00:00Z'}),
    ]);

    expect(readStoredKeys()).toEqual(['sa-kept:2026-11-01T09:00:00Z']);
    expect(service.isDismissed(kept)).toBeTrue();
  });
});
