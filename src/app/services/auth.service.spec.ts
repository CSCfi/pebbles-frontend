import { provideHttpClientTesting } from '@angular/common/http/testing';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { ENVIRONMENT_SPECIFIC_INTERCEPTORS } from '../../environments/environment';
import { AuthService } from './auth.service';
import { ServiceAnnouncementService } from './service-announcement.service';
import { MOCK_AGREEMENT_VERSION } from '../interceptors/mock.interceptor';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { of } from 'rxjs';
import { EventService, LoginStatusChange } from './event.service';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        RouterModule.forRoot([]),
      ],
      providers: [
        provideHttpClient(withInterceptors(ENVIRONMENT_SPECIFIC_INTERCEPTORS)),
        provideHttpClientTesting(),
      ]
    });
    service = TestBed.inject(AuthService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should ask to accept the terms before login',
    (done: DoneFn) => {
      return service.login('admin@example.org', 'admin').subscribe(resp => {
        expect(resp).toEqual({
          user_id: '1',
          terms_agreed: false,
          terms_updated: false,
          agreement_version: MOCK_AGREEMENT_VERSION,
        });
        done();
      });
    });

  it('should ask again when another terms version was accepted',
    (done: DoneFn) => {
      return service.login('admin@example.org', 'admin', 'signed', 'stale').subscribe(resp => {
        expect(resp).toEqual({
          user_id: '1',
          terms_agreed: false,
          terms_updated: true,
          agreement_version: MOCK_AGREEMENT_VERSION,
        });
        done();
      });
    });

  it('should allow login when the current terms are accepted',
    (done: DoneFn) => {
      return service.login('admin@example.org', 'admin', 'signed', MOCK_AGREEMENT_VERSION).subscribe(resp => {
        expect(resp).toEqual({
          token: 'fake-token',
          user_id: '1',
          terms_agreed: true,
          is_admin: true,
          is_workspace_owner: true,
          is_workspace_manager: true
        });
        done();
      });
    });

  it('should clear the session but keep dismissed announcements on logout', () => {
    const dismissedKey = ServiceAnnouncementService.DISMISSED_STORAGE_KEY;
    const dismissed = JSON.stringify(['sa-1:2026-11-01T09:00:00Z']);
    localStorage.setItem('token', 'fake-token');
    localStorage.setItem('user_name', 'admin@example.org');
    localStorage.setItem(dismissedKey, dismissed);
    // Stop the redirect to the sign-out page
    const open = spyOn(window, 'open');

    service.logout();

    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('user_name')).toBeNull();
    expect(localStorage.getItem(dismissedKey)).toBe(dismissed);
    expect(open).toHaveBeenCalled();
    localStorage.removeItem(dismissedKey);
  });

  [
    {reply: {token: 't', terms_agreed: true}, events: [LoginStatusChange.login]},
    {reply: {token: null, terms_agreed: false}, events: []},
  ].forEach(({reply, events}) => {
    it(`should announce ${events.length} login(s) for ${JSON.stringify(reply)}`, fakeAsync(() => {
      spyOn(TestBed.inject(HttpClient), 'post').and.returnValue(of(reply));
      const seen: LoginStatusChange[] = [];
      const subscription = TestBed.inject(EventService).loginStatus$.subscribe(change => seen.push(change));

      service.login('user@example.org', 'user').subscribe();
      tick(1);

      expect(seen).toEqual(events);
      subscription.unsubscribe();
    }));
  });
});
