import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ENVIRONMENT_SPECIFIC_INTERCEPTORS } from 'src/environments/environment';
import { MaterialModule } from 'src/app/material.module';
import { WelcomePageComponent } from './welcome-page.component';
import { HttpErrorResponse, HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { of } from 'rxjs';
import { AuthService } from 'src/app/services/auth.service';

describe('WelcomePageComponent', () => {
  let component: WelcomePageComponent;
  let fixture: ComponentFixture<WelcomePageComponent>;
  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [
        WelcomePageComponent,
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      imports: [
        FormsModule,
        ReactiveFormsModule,
        RouterModule.forRoot([]),
        MaterialModule,
        NgOptimizedImage,
      ],
      providers: [
        provideHttpClient(withInterceptors(ENVIRONMENT_SPECIFIC_INTERCEPTORS)),
        provideHttpClientTesting(),
      ]
    })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(WelcomePageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should report an API error from the response body', () => {
    component['setLoginError'](new HttpErrorResponse({status: 401, error: 'Invalid user or password'}));
    expect(component.loginError).toEqual(['Invalid user or password']);
  });

  it('should not report the ingress error page as a login error', () => {
    component['setLoginError'](new HttpErrorResponse({
      status: 503,
      error: '<html><body><h1>Application is not available</h1></body></html>'
    }));
    expect(component.loginError).toEqual(['Cannot connect to the API, please try again later']);
  });

  it('should not report an HTML error page served under any other status', () => {
    component['setLoginError'](new HttpErrorResponse({
      status: 404,
      headers: new HttpHeaders({'content-type': 'text/html'}),
      error: '<html><body><h1>Application is not available</h1></body></html>'
    }));
    expect(component.loginError).toEqual(['Cannot connect to the API, please try again later']);
  });

  it('should not report an unparseable HTML body as a login error', () => {
    component['setLoginError'](new HttpErrorResponse({
      status: 500,
      error: {error: new SyntaxError('Unexpected token <'), text: '<html><body><h1>Application is not available</h1></body></html>'}
    }));
    expect(component.loginError).toEqual(['Cannot connect to the API, please try again later']);
  });

  it('should report something when the response carries no error at all', () => {
    component['setLoginError'](new HttpErrorResponse({status: 500}));
    expect(component.loginError).toEqual(['Login failed, please try again']);
  });

  // logs in with the first reply, the rest answer the following logins
  function openTermsDialog(...replies: object[]): jasmine.Spy {
    const login = spyOn(TestBed.inject(AuthService), 'login').and.returnValues(...replies.map(reply => of(reply)));
    spyOn(component.publicConfigService, 'getAgreementLogoPath').and.returnValue('/logo.svg');
    component.openSpecialLoginDialog();
    component.onLogin();
    return login;
  }

  afterEach(() => localStorage.clear());

  [
    {reply: {terms_agreed: false, terms_updated: false}, updated: false},
    {reply: {terms_agreed: false}, updated: false},
    {reply: {terms_agreed: false, terms_updated: true}, updated: true},
  ].forEach(({reply, updated}) => {
    it(`should ${updated ? '' : 'not '}tell that the terms were updated for ${JSON.stringify(reply)}`, () => {
      openTermsDialog(reply);
      fixture.detectChanges();

      const text = document.querySelector('.special-login-dialog-terms').textContent;
      expect(text.includes('have been updated')).toBe(updated);
      expect(text.includes('Before continuing')).toBe(!updated);
      expect(text).not.toContain('Terms version');
    });
  });

  it('should echo the shown terms version and ask again when the terms changed meanwhile', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const login = openTermsDialog(
      {terms_agreed: false, terms_updated: false, agreement_version: 'v1'},
      {terms_agreed: false, terms_updated: true, agreement_version: 'v2'},
      {terms_agreed: true, token: 't'},
    );

    component.onTermsAgree();
    expect(login.calls.mostRecent().args.slice(2)).toEqual(['signed', 'v1']);
    expect(navigate).not.toHaveBeenCalled();
    fixture.detectChanges();
    const text = document.querySelector('.special-login-dialog-terms').textContent;
    expect(text).toContain('have been updated');
    expect(text).toContain('Terms version: v2');

    component.onTermsAgree();
    expect(login.calls.mostRecent().args.slice(2)).toEqual(['signed', 'v2']);
    expect(navigate).toHaveBeenCalledWith('/main');
  });
});
