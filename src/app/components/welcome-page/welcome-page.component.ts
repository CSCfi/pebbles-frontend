import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from "@angular/forms";
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { ActivatedRoute, Data, Router } from '@angular/router';
import { catchError, finalize, tap } from 'rxjs/operators';
import { AuthService } from '../../services/auth.service';
import { PublicConfigService } from '../../services/public-config.service';
import { ServiceAnnouncementService } from '../../services/service-announcement.service';
import { Utilities } from '../../utilities';

@Component({
  selector: 'app-welcome-page',
  templateUrl: './welcome-page.component.html',
  styleUrls: ['./welcome-page.component.scss'],
  standalone: false
})
export class WelcomePageComponent implements OnInit {
  private activatedRoute = inject(ActivatedRoute);
  private router = inject(Router);
  private formBuilder = inject(UntypedFormBuilder);
  private authService = inject(AuthService);
  publicConfigService = inject(PublicConfigService);
  private serviceAnnouncementService = inject(ServiceAnnouncementService);

  public context: Data;

  @ViewChild('specialLoginDialogTerms') specialLoginDialogTerms: TemplateRef<any>;
  @ViewChild('processingSpecialLogin') processingSpecialLogin: TemplateRef<any>;
  @ViewChild('specialLoginDialog') specialLoginDialog: TemplateRef<any>;

  public loginClicked: boolean;
  public acceptTermsClicked: boolean;
  public termsUpdated = false;
  // the version of the terms the dialog is showing, echoed back on acceptance
  public agreementVersion: string = null;
  public loginFormGroup: UntypedFormGroup;

  readonly dialog = inject(MatDialog);
  loginError: string[] = [];

  private dialogRef: MatDialogRef<any, any>;
  private dialogRefTerms: MatDialogRef<any, any>;

  ngOnInit(): void {
    this.activatedRoute.data.subscribe(data => {
      this.context = data;
    });

    this.loginFormGroup = this.formBuilder.group({
      ext_id: ['', [Validators.required]],
      password: ['', [Validators.required]]
    });

    // public service announcements do not need authentication, fetch them right away
    this.serviceAnnouncementService.fetchPublicServiceAnnouncements().subscribe();
  }

  onLogin(): void {
    this.loginClicked = true;
    const ext_id = this.loginFormGroup.controls.ext_id.value.trim();
    const password = this.loginFormGroup.controls.password.value.trim();
    this.authService.login(ext_id, password).pipe(
      tap(session => {
        if (!session.terms_agreed) {
          this.setTermsPrompt(session);
          this.dialogRef.close();
          this.openSpecialLoginDialogTerms();
          return;
        }
        localStorage.setItem('token', btoa(session.token + ':'));
        localStorage.setItem('user_id', session.user_id);
        localStorage.setItem('user_name', ext_id);
        localStorage.setItem('is_admin', session.is_admin);
        localStorage.setItem('is_workspace_owner', session.is_workspace_owner);
        localStorage.setItem('is_workspace_manager', session.is_workspace_manager);
        localStorage.setItem('is_sidenav_open', 'true');

        this.dialogRef.close();
        this.router.navigateByUrl('/main').then();
      }),
      catchError(err => {
        this.setLoginError(err);
        throw err;
      }),
      finalize(() => {
        this.loginClicked = false;
      }),
    ).subscribe();
  }

  onTermsAgree(): void {
    this.loginError = [];
    this.acceptTermsClicked = true;
    const ext_id = this.loginFormGroup.controls.ext_id.value.trim();
    const password = this.loginFormGroup.controls.password.value.trim();
    const agreement_sign: string = 'signed';
    this.authService.login(ext_id, password, agreement_sign, this.agreementVersion).pipe(
      tap(session => {
        if (!session.terms_agreed) {
          // the terms changed while the dialog was open, ask again
          this.setTermsPrompt(session);
          return;
        }
        localStorage.setItem('token', btoa(session.token + ':'));
        localStorage.setItem('user_id', session.user_id);
        localStorage.setItem('user_name', ext_id);
        localStorage.setItem('is_admin', session.is_admin);
        localStorage.setItem('is_workspace_owner', session.is_workspace_owner);
        localStorage.setItem('is_workspace_manager', session.is_workspace_manager);
        localStorage.setItem('is_sidenav_open', 'true');
        this.dialogRefTerms.close();
        this.router.navigateByUrl('/main').then();
      }),
      catchError(err => {
        this.setLoginError(err);
        throw err;
      }),
      finalize(() => {
        this.acceptTermsClicked = false;
      }),
    ).subscribe();
  }

  private setLoginError(err: HttpErrorResponse): void {
    this.loginError = [];
    if (Utilities.isApiUnreachable(err)) {
      this.loginError.push('Cannot connect to the API, please try again later');
      return;
    }
    // extract errors
    if (typeof err.error === 'string') {
      // strings are simple
      this.loginError.push(err.error);
    } else if (err.error) {
      // the other case is 422 with a dictionary stating the errors in the form
      for (let k of Object.keys(err.error)) {
        this.loginError.push(`${k} ${err.error[k]}`);
      }
    }
    // never leave the dialog without feedback, whatever the response carried
    if (!this.loginError.length) {
      this.loginError.push('Login failed, please try again');
    }
  }

  openSpecialLoginDialog(): void {
    this.loginError = [];
    this.dialogRef = this.dialog.open(this.specialLoginDialog, {
      height: 'auto',
      width: '400px',
    });
  }

  private setTermsPrompt(session: any): void {
    this.termsUpdated = session.terms_updated;
    this.agreementVersion = session.agreement_version;
  }

  openSpecialLoginDialogTerms(): void {
    this.loginError = [];
    this.dialogRefTerms = this.dialog.open(this.specialLoginDialogTerms, {
      height: 'auto',
      width: '480px',
    });
  }
}
