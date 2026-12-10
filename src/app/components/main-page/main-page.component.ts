import { Component, DestroyRef, HostListener, inject, OnInit, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSidenav } from '@angular/material/sidenav';
import { ActivatedRoute, Data, NavigationEnd, Router } from '@angular/router';
import { PublicConfigService } from "../../services/public-config.service";
import { ServiceAnnouncementService } from '../../services/service-announcement.service';
import { Utilities } from '../../utilities';

@Component({
  selector: 'app-main-page',
  templateUrl: './main-page.component.html',
  styleUrls: ['./main-page.component.scss'],
  standalone: false
})
export class MainPageComponent implements OnInit {
  serviceAnnouncementService = inject(ServiceAnnouncementService);
  publicConfigService = inject(PublicConfigService);
  public pageContext: Data;

  @ViewChild('sidenav', {static: false}) sidenav: MatSidenav;
  public isSideNavOpen = true;
  private activatedRoute = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private minWorkAreaWidth = 1250;

  @HostListener('window:resize', ['$event'])
  onResize(): void {
    this.setSideNav();
  }

  ngOnInit(): void {
    this.setSideNav();
    this.updatePageContext();
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.updatePageContext();
      }
    });
    // Service announcements which needs authentication
    this.serviceAnnouncementService.fetchServiceAnnouncements().subscribe();
  }

  private updatePageContext(): void {
    this.pageContext = Utilities.getDeepestRouteData(this.activatedRoute.snapshot);
  }

  setSideNav(): void {
    if (localStorage.getItem('is_sidenav_open') === 'true') {
      // ---- Auto close side-navigation
      this.isSideNavOpen = window.innerWidth > this.minWorkAreaWidth;
    } else {
      this.isSideNavOpen = false;
    }
  }

  toggleSideNav(): void {
    this.isSideNavOpen = !this.isSideNavOpen;
    localStorage.setItem('is_sidenav_open', String(this.isSideNavOpen));
  }
}
