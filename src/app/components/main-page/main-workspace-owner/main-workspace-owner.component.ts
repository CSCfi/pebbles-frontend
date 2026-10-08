import { AfterViewInit, Component, ElementRef, inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatTabChangeEvent, MatTabGroup } from '@angular/material/tabs';
import { ActivatedRoute, Data, Router } from '@angular/router';
import { forkJoin, Observable, Subscription } from 'rxjs';
import { finalize, tap } from 'rxjs/operators';
import { ApplicationTemplate } from 'src/app/models/application-template';
import { User } from 'src/app/models/user';
import { LifeCycleNote, Workspace } from 'src/app/models/workspace';
import { AccountService } from 'src/app/services/account.service';
import { ApplicationTemplateService } from 'src/app/services/application-template.service';
import { ApplicationService } from 'src/app/services/application.service';
import { AuthService } from 'src/app/services/auth.service';
import { EventService } from 'src/app/services/event.service';
import { PublicConfigService } from 'src/app/services/public-config.service';
import { WorkspaceService } from 'src/app/services/workspace.service';
import { Application } from "../../../models/application";
import { DialogComponent } from '../../shared/dialog/dialog.component';
import { MainWorkspaceFormComponent } from '../main-workspace-form/main-workspace-form.component';

export enum TabType {
  Applications,
  Members,
  CustomImages,
  Config,
}

@Component({
  selector: 'app-main-workspace-owner',
  templateUrl: './main-workspace-owner.component.html',
  styleUrls: ['./main-workspace-owner.component.scss'],
  standalone: false
})
export class MainWorkspaceOwnerComponent implements OnInit, AfterViewInit, OnDestroy {
  dialog = inject(MatDialog);
  private activatedRoute = inject(ActivatedRoute);
  private router = inject(Router);
  private workspaceService = inject(WorkspaceService);
  private authService = inject(AuthService);
  private accountService = inject(AccountService);
  private applicationService = inject(ApplicationService);
  private applicationTemplateService = inject(ApplicationTemplateService);
  private eventService = inject(EventService);
  publicConfigService = inject(PublicConfigService);


  public context: Data;
  public workspaces: Workspace[] = null;
  public isWorkspaceDeleted = false;
  public isJoinCodeCopied = false;
  public selectedTabType: TabType = TabType.Applications;
  public workspaceIdControl = new FormControl<string>('');
  public isAppFormOpen: boolean;
  public isWorkspaceFormOpen: boolean = false;
  public selectedApplicationId: string;

  protected readonly TabType = TabType;

  // store subscriptions here for unsubscribing destroy time
  private subscriptions: Subscription[] = [];
  private isDeleteInFlight = false;
  private selectedWorkspaceId: string;
  private user: User;
  private createDemoWorkspaceClickTs: number;

  @ViewChild(MatTabGroup) private tabGroup: MatTabGroup;
  @ViewChild('customImagesTabLabel', {read: ElementRef}) private customImagesTabLabel!: ElementRef;

  public tourSteps = [
    {
      id: 1,
      icon: 'import_contacts',
      content: 'Launch and host applications',

    },
    {
      id: 2,
      icon: 'groups_3',
      content: 'Invite users to share applications and data with students or team members',

    },
    {
      id: 3,
      icon: 'app_registration',
      content: 'Customize applications by adding data and libraries',
    },
  ];

  constructor() {
    this.createDemoWorkspaceClickTs = 0;
  }

  get isDemoButtonShown(): boolean {
    // check that we know about our workspaces and that there is more than 2 seconds since the last click
    return this.workspaces?.length === 0
      && Date.now() - this.createDemoWorkspaceClickTs > 2 * 1000;
  }

  get isNoWorkspace(): boolean {
    return this.workspaces?.length === 0;
  }

  get isCustomImagesFeatureEnabled(): boolean {
    return this.publicConfigService.isFeatureEnabled('customImages');
  }

  get isWorkspaceExpired(): boolean {
    return this.workspaceService.hasExpired(this.selectedWorkspace);
  }

  isExpired(workspace: Workspace): boolean {
    return this.workspaceService.hasExpired(workspace);
  }

  get selectedWorkspace(): Workspace {
    return this.workspaceService.getWorkspaceById(this.selectedWorkspaceId);
  }

  ngOnInit(): void {
    this.activatedRoute.data.subscribe(data => {
      this.context = data;
    });
    // ---- Subscriptions to event Subjects
    this.subscriptions.push(this.eventService.applicationDataUpdate$.subscribe(_ => {
      this.refreshView();
    }));
    this.subscriptions.push(this.eventService.workspaceDataUpdate$.subscribe(_ => {
      this.refreshView();
    }));
    this.subscriptions.push(this.eventService.workspaceMemberDataUpdate$.subscribe(_ => {
      this.refreshView();
    }));
    this.subscriptions.push(this.eventService.userDataUpdate$.subscribe(_ => {
      this.refreshView();
    }));

    // ---- Restore workspace/tab selection from queryParams.
    // ---- Must run before the user-branch refreshView() below, or it would autoselect workspaces[0]
    this.activatedRoute.queryParamMap.subscribe(paramMap => {
      if (paramMap.get('id')) {
        this.selectedWorkspaceId = paramMap.get('id');
      }
      if (paramMap.get('tab')) {
        if (paramMap.get('tab') === 'undefined') {
          this.selectedTabType = TabType.Applications;
        } else {
          this.selectedTabType = +paramMap.get('tab');
        }
      } else {
        this.selectedTabType = TabType.Applications;
      }
      if (paramMap.get('edit')) {
        this.isAppFormOpen = true;
        if (paramMap.get('edit') !== 'new') {
          this.selectedApplicationId = paramMap.get('edit');
        } else {
          this.selectedApplicationId = 'new';
        }
      } else {
        this.isAppFormOpen = false;
      }

      // no-op on init (user unset); this re-renders the view on later queryParam changes
      this.refreshView();
    });

    this.user = this.accountService.get(this.authService.getUserId());
    // render right away if we already have the account, otherwise populate it first
    if (this.user) {
      this.refreshView();
    } else {
      this.accountService.fetchAccount(this.authService.getUserId()).subscribe(user => {
        this.user = user;
        this.refreshView();
      });
      this.accountService.fetchWorkspaceMemberships(this.authService.getUserId()).subscribe();
    }
    this.workspaceService.fetchWorkspaces().subscribe();
  }

  ngAfterViewInit() {
    this.eventService.uiEffect$.subscribe((isStarting) => {
      this.triggerCustomImageTabLabelShake(isStarting);
    });
  }

  ngOnDestroy(): void {
    // unsubscribe from Subjects
    this.subscriptions.map(x => x.unsubscribe());
  }

  isManageableWorkspace(ws: Workspace): boolean {
    return Workspace.isManageable(ws);
  }

  refreshView(): void {
    // Avoid refreshing view until both the account and the workspaces have loaded
    if (!(this.user && this.workspaceService.isInitialized)) {
      return;
    }
    // ---- admins see all workspaces
    if (this.user.is_admin) {
      this.workspaces = this.workspaceService.getWorkspaces();
    } else {
      // list manageable workspaces
      this.workspaces = this.workspaceService.getWorkspaces().filter(this.isManageableWorkspace);
    }
    this.workspaces = Workspace.sortWorkspaces(this.workspaces, ['expiry', 'role', 'create_ts']);
    this.workspaceIdControl = new FormControl<string>(this.selectedWorkspaceId);

    // figure out if the selected workspace exists and whether we should show the deletion message
    // or autoselect a workspace
    const hasLiveSelection = this.workspaces.some(ws => ws.id === this.selectedWorkspaceId);
    if (hasLiveSelection) {
      this.isWorkspaceDeleted = false;
    } else if (!this.isWorkspaceDeleted && !this.isDeleteInFlight && this.workspaces.length > 0) {
      // autoselect first workspace unless we need to show the deletion message
      this.selectWorkspace(this.workspaces[0].id, TabType.Applications);
    }
  }

  selectWorkspace(workspaceId: string, tabType: TabType | undefined): void {
    this.isJoinCodeCopied = false;
    if (this.isWorkspaceDeleted) {
      tabType = TabType.Applications;
    }
    this.isWorkspaceDeleted = false;
    // save the workspace selection in url parameters to restore navigation state after a reload
    this.router.navigate([], {
      relativeTo: this.activatedRoute,
      queryParams: {
        id: workspaceId,
        tab: tabType,
        edit: null
      },
      queryParamsHandling: 'merge'
    }).then(() => {
    });
  }

  isOwner(workspace: Workspace): boolean {
    return workspace.owner_ext_id === this.user?.ext_id;
  }

  isQuotaLeft(): boolean {
    // no quota for admin
    if (this.authService.isAdmin) {
      return true;
    }
    const ownedWorkspaces = this.workspaceService.getWorkspaces().filter(x => this.isOwner(x));
    return this.user && ownedWorkspaces.length < this.user.workspace_quota;
  }

  isWorkspaceSelected(workspace: Workspace): boolean {
    return workspace.id === this.selectedWorkspaceId;
  }

  // ---- workspace creation
  // ----------------------------------------

  openWorkspaceCreationDialog(): void {
    this.isWorkspaceFormOpen = true;
    const dialogRef = this.dialog.open(MainWorkspaceFormComponent, {
      width: '800px',
      height: '850px',
      autoFocus: false,
    });

    dialogRef.afterClosed().subscribe(resp => {
      if (resp) {
        this.selectWorkspace(resp.id, TabType.Applications);
      }
      this.isWorkspaceFormOpen = false;
    });
  }

  createDemoWorkspaces(): void {
    this.createDemoWorkspaceClickTs = Date.now();
    if (this.workspaceService.getOwnedWorkspaces(this.user).length > 0) {
      // user already has workspaces, refusing to create demo workspace
      return;
    }
    let demoAppDefinitions = this.publicConfigService.getDemoApplicationDefinitions();
    if (!demoAppDefinitions) {
      window.alert('Error: no demo application definitions found');
      return;
    }

    // create demo workspace with 30 days of lifetime
    this.workspaceService.createWorkspace(
      Workspace.DEMO_WORKSPACE_NAME,
      `Demo workspace for ${this.authService.getUserName()}.
       <br>
       Use the demo workspace exclusively for testing or demonstrations.
       Set up separate workspaces for all other activities.`,
      Math.floor((Date.now() / 1000) + (86400 * 30)),
      'fixed-time-course',
    ).subscribe((ws) => {
      // create example applications
      const appPostObservables: Observable<Application>[] = [];

      for (let demoAppDef of demoAppDefinitions) {
        const exampleTemplateName = demoAppDef.templateName ?? ApplicationTemplate.EXAMPLE_TEMPLATE_NAME;

        const appTemplate = this.applicationTemplateService.getApplicationTemplates().find((x) => {
          return x.name === exampleTemplateName;
        });

        appPostObservables.push(this.applicationService.createApplication(
          ws.id,
          demoAppDef.name,
          demoAppDef.description,
          appTemplate.id,
          appTemplate.base_config.labels,
          appTemplate.base_config.maximum_lifetime,
          {
            download_method: 'none',
            memory_gib: 1.0,
            enable_shared_folder: true,
            enable_user_work_folder: true,
          },
          demoAppDef.isEnabled ?? false,
        ));
      }
      forkJoin(appPostObservables).subscribe(_ => {
        this.applicationService.fetchApplications().subscribe(_ => {
          this.selectWorkspace(ws.id, TabType.Applications);
        });
      });
    });
  }

  openJoinCodeDialog(workspace: Workspace): void {
    const dialogRef = this.dialog.open(DialogComponent, {
      width: '500px',
      autoFocus: false,
      data: {
        dialogTitle: 'Workspace join code',
        dialogContent: `<p>Share the join code below to the users you want to share your workspace.</p>`,
        dialogClipboard: workspace.join_code,
        dialogActions: ['close']
      }
    });
    dialogRef.afterClosed().subscribe();
  }

  openDeleteWorkspaceDialog(workspaceId: string): void {
    const ws = this.workspaceService.getWorkspaceById(workspaceId);
    if (!ws) {
      return;
    }
    this.dialog.open(DialogComponent, {
      width: '500px',
      autoFocus: false,
      data: {
        dialogTitle: 'Delete Workspace',
        dialogContent: `<p>Are you sure to delete the workspace "${ws.name}"?</p>`,
        dialogActions: ['confirm', 'cancel'],
        dialogConfig: {
          confirmAction: () => {
            // set isDeleteInFlight to keep workspace selection mechanism from autoselecting
            this.isDeleteInFlight = true;
            return this.workspaceService.deleteWorkspace(ws.id).pipe(
              tap(() => this.isWorkspaceDeleted = true),
              finalize(() => this.isDeleteInFlight = false),
            );
          }
        }
      }
    });
  }

  getMembershipType(workspace: Workspace): string {
    return workspace.membership_type === 'manager' ? 'co-owner' : workspace.membership_type;
  }

  handleTabChange($event: MatTabChangeEvent): void {

    this.selectedTabType = $event.index;

    // save the workspace selection in url parameters to restore navigation state after a reload
    this.router.navigate([], {
      relativeTo: this.activatedRoute,
      queryParams: {
        tab: this.selectedTabType,
        edit: null
      },
      queryParamsHandling: 'merge'
    }).then();
  }

  focusTab(idx: number): void {
    if (!this.tabGroup) {
      setTimeout(() => this.focusTab(idx), 0);
      return;
    }
    this.tabGroup.selectedIndex = idx;
  }

  openCourseRequest(): void {
    window.open(this.publicConfigService.getCourseRequestFormUrl(), '_blank');
  }

  getWorkspaceById(id: string): Workspace {
    return this.workspaceService.getWorkspaceById(id);
  }

  getItemLifecycleNote(workspace: Workspace): LifeCycleNote | null {
    return this.workspaceService.getLifecycleNote(workspace);
  }

  getWorkspaceClasses(workspace: Workspace) {
    if (!workspace) {
      return {};
    }

    return {
      'selected': this.isWorkspaceSelected(workspace),
      [this.getItemLifecycleNote(workspace)]: true,
      [this.getMembershipType(workspace)]: true
    };
  }

  closeForm() {
    this.isAppFormOpen = false;
  }

  triggerCustomImageTabLabelShake(isStarting: boolean): void {
    if (!this.customImagesTabLabel) {
      return;
    }
    const el = this.customImagesTabLabel.nativeElement;
    const label = el.querySelector('#mat-tab-label-0-2') || el;

    if (isStarting) {
      label.classList.add('shake-vertical');
    } else {
      setTimeout(() => label.classList.remove('shake-vertical'), 400);
    }
  }

  getContactEmail(): string {
    return this.publicConfigService.getContactEmail();
  }
}

