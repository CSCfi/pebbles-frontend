import { SelectionModel } from '@angular/cdk/collections';
import { Component, inject, Input, OnChanges, OnDestroy, OnInit, SimpleChanges, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { Data, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { Application } from 'src/app/models/application';
import { ApplicationType } from 'src/app/models/application-template';
import { Workspace } from "src/app/models/workspace";
import { AppIcon, ApplicationService } from 'src/app/services/application.service';
import { EventService } from 'src/app/services/event.service';
import { PublicConfigService } from 'src/app/services/public-config.service';
import { SystemNotificationService } from 'src/app/services/system-notification.service';
import { WorkspaceService } from 'src/app/services/workspace.service';
import { Utilities } from 'src/app/utilities';
import { AuthService } from "../../../services/auth.service";
import { DialogComponent } from '../../shared/dialog/dialog.component';
import {
  MainApplicationAdvancedFormComponent
} from "../main-application-advanced-form/main-application-advanced-form.component";
import {
  MainApplicationWizardFormComponent
} from '../main-application-wizard-form/main-application-wizard-form.component';

export interface ApplicationRow {
  select: boolean;
  index: number;
  id: string;
  name: string;
  description: string;
  type: ApplicationType;
  isEnabled: boolean;
  lifetime: number;
  labels: string[];
  sessionId: string;
  workspaceName: string;
  memory: number;
  sharedFolderEnabled: boolean;
  workFolderEnabled: boolean;
  maximumConcurrentSessions: number,
}

@Component({
  selector: 'app-main-workspace-applications',
  templateUrl: './main-workspace-applications.component.html',
  styleUrls: ['./main-workspace-applications.component.scss'],
  standalone: false
})
export class MainWorkspaceApplicationsComponent implements OnInit, OnDestroy, OnChanges {
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private applicationService = inject(ApplicationService);
  private eventService = inject(EventService);
  private workspaceService = inject(WorkspaceService);
  private systemNotificationService = inject(SystemNotificationService);
  publicConfigService = inject(PublicConfigService);
  private authService = inject(AuthService);


  // store subscriptions here for unsubscribing at destroy time
  private subscriptions: Subscription[] = [];

  public displayedColumns: string[] = ['thumbnail', 'info', 'meta', 'launch', 'menu'];
  public dataSource: MatTableDataSource<ApplicationRow> = null;
  public selection = new SelectionModel<ApplicationRow>(true, []);

  // ---- Paginator
  public isPaginatorVisible = false;
  public minUnitNumber = 25;
  public pageSizeOptions = [this.minUnitNumber];

  @ViewChild(MatPaginator) paginator: MatPaginator;
  @Input() context: Data;
  @Input() workspace: Workspace;
  @Input() isWorkspaceExpired = false;
  @Input() isFormOpen = false;
  @Input() selectedApplicationId: string | null;

  @ViewChild(MainApplicationAdvancedFormComponent) advancedFormComponent!: MainApplicationAdvancedFormComponent;

  ngOnInit(): void {
    this.subscriptions.push(this.eventService.applicationDataUpdate$.subscribe(_ => {
      this.rebuildDataSource();
    }));
  }

  ngOnChanges(changes: SimpleChanges): void {
    // the workspace input is re-emitted on every workspace refresh, so compare ids
    const ws = changes.workspace;
    if (ws && ws.previousValue?.id !== ws.currentValue?.id && this.paginator) {
      this.paginator.pageIndex = 0;
    }
    // clear old data and rebuild data source
    this.dataSource = null;
    this.rebuildDataSource();
  }

  ngOnDestroy(): void {
    // unsubscribe from Subjects
    this.subscriptions.map(x => x.unsubscribe());
  }

  rebuildDataSource(): void {
    // we need the applicationService to be ready
    if (!this.applicationService.isInitialized) {
      return;
    }
    // wait for paginator to be initialized by Angular, otherwise defer to next tick
    if (!(this.paginator)) {
      setTimeout(() => this.rebuildDataSource(), 0);
      return;
    }
    const applications = this.applicationService.getApplicationsByWorkspaceId(this.workspace.id).sort(
      (a, b) => Number(b.is_enabled) - Number(a.is_enabled));
    this.dataSource = this.composeDataSource(applications);
    this.pageSizeOptions = Utilities.getPageSizeOptions(this.dataSource, this.minUnitNumber);
    this.isPaginatorVisible = this.dataSource.data.length > this.minUnitNumber;
    this.paginator.length = this.dataSource.data.length;
    this.dataSource.paginator = this.paginator;
  }

  composeDataSource(applications: Application[]): MatTableDataSource<ApplicationRow> {
    const workspace = this.workspaceService.getWorkspaceById(this.workspace.id);
    return new MatTableDataSource(
      applications.map((app, i) => {
        return {
          select: false,
          isEnabled: app.is_enabled,
          index: i,
          id: app.id,
          name: app.name,
          template: app.template_name,
          description: app.description,
          type: app.application_type,
          lifetime: app.maximum_lifetime,
          labels: app.labels,
          sessionId: app.session_id,
          workspaceName: app.workspace_name,
          workFolderEnabled: app.info?.work_folder_enabled,
          sharedFolderEnabled: this.applicationService.isSharedFolderEnabled(
            app, app.workspace_name.startsWith('System.')),
          memory: app.info?.memory,
          maximumConcurrentSessions: Math.trunc(workspace.memory_limit_gib / app.info.memory_gib),
        };
      })
    );
  }

  // getLifetime(number): string {
  //   const hours = Number(this.application.maximum_lifetime) / 3600;
  //   const mins = Number(this.application.maximum_lifetime) % 3600;
  //   return (hours > 0 ? `${hours}h` : '') + (mins > 0 ? `${mins / 100}m` : '');
  // }

  /** Whether the number of selected elements matches the total number of rows. */
  // isAllSelected(): boolean {
  //   const numSelected = this.selection.selected.length;
  //   const numRows = this.dataSource.data.length;
  //   return numSelected === numRows;
  // }

  /** Selects all rows if they are not all selected; otherwise clear selection. */
  // masterToggle(): void {
  //   this.isAllSelected() ?
  //     this.selection.clear() :
  //     this.dataSource.data.forEach(row => this.selection.select(row));
  // }

  /** The label for the checkbox on the passed row */
  // checkboxLabel(row?: ApplicationTable): string {
  //   if (!row) {
  //     return `${this.isAllSelected() ? 'select' : 'deselect'} all`;
  //   }
  //   return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.index + 1}`;
  // }

  getTargetApplication(id: string): Application {
    return this.applicationService.getApplicationById(id);
  }

  toggleApplicationActivation(isActive: boolean, applicationId: string): void {
    const application = this.getTargetApplication(applicationId);
    application.is_enabled = isActive;
    this.applicationService.updateApplication(application).subscribe();
  }

  openCopyApplicationDialog(applicationId: string): void {
    const availableWorkspaces = this.workspaceService.getManagedWorkspaces(this.authService.getUserId())
      .filter(ws => !this.workspaceService.hasExpired(ws));
    const availableWorkspaceOptions = [];
    for (let ws of availableWorkspaces) {
      availableWorkspaceOptions.push(
        {
          value: ws.id,
          viewValue: ws.name,
        }
      );
    }

    const application = this.getTargetApplication(applicationId);
    this.dialog.open(DialogComponent, {
      width: '800px',
      height: 'auto',
      maxHeight: '95vh',
      data: {
        dialogTitle: `Copying application "${application.name}"`,
        dialogContent: 'Select target workspace for copy below.',
        dialogSelectOptions: availableWorkspaceOptions,
        dialogSelectPlaceholder: 'Select target workspace',
        dialogActions: ['submit', 'cancel']
      }
    }).afterClosed().subscribe(res => {
      if (!res) {
        return;
      }
      const targetWs = this.workspaceService.getWorkspaceById(res);
      this.applicationService.copyApplication(application, targetWs.id).subscribe(_ => {
        this.systemNotificationService.displayResult(
          `Application "${application.name}" was copied to workspace "${targetWs.name}".`);
      });
    });
  }

  deleteApplication(applicationId: string): void {
    const application = this.getTargetApplication(applicationId);
    if (!confirm(`Are you sure you want to delete this application "${application.name}"?`)) {
      return;
    }
    this.applicationService.deleteApplication(application).subscribe();
  }

  openApplicationWizardDialog(): void {
    this.dialog.open(MainApplicationWizardFormComponent, {
      width: '1000px',
      height: 'auto',
      maxHeight: '95vh',
      autoFocus: false,
      data: {
        workspaceId: this.workspace.id,
        isWorkspacePublic: this.workspaceService.getWorkspaceById(this.workspace.id).name.startsWith('System.')
      }
    }).afterClosed().subscribe(applicationId => {
      if (applicationId) {
        this.openAdvancedForm(applicationId)
      }
    });
  }

  getApplicationIcon(labels: string[]): AppIcon {
    return this.applicationService.getApplicationIcon(labels);
  }

  getApplicationTypeName(type: ApplicationType, labels: string[] = []): string {
    return this.applicationService.applicationTypeName(type, labels);
  }

  openAdvancedForm(applicationId: string | null): void {
    this.router.navigate([], {
      queryParams: {
        edit: applicationId,
      }, queryParamsHandling: 'merge'
    }).then(r => {
        setTimeout(() => {
          this.advancedFormComponent?.focusFirstInput();
        }, 100);
      }
    );
  }
}
