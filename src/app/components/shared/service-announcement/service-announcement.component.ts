import { Component, inject, Input } from '@angular/core';
import { Data } from '@angular/router';
import { ServiceAnnouncement } from '../../../models/service-announcement';
import { ServiceAnnouncementService } from '../../../services/service-announcement.service';

@Component({
  selector: 'app-service-announcement',
  templateUrl: './service-announcement.component.html',
  styleUrls: ['./service-announcement.component.scss'],
  standalone: false
})
export class ServiceAnnouncementComponent {
  private serviceAnnouncementService = inject(ServiceAnnouncementService);
  @Input() context: Data;
  // ---- Off on the welcome page, regardless of is_dismissible
  @Input() isDismissible = true;

  getServiceAnnouncements(): ServiceAnnouncement[] {
    const items = this.getTargetedServiceAnnouncements(this.context?.identifier);
    return this.isDismissible
      ? items.filter(item => !this.serviceAnnouncementService.isDismissed(item))
      : items;
  }

  getDismissedServiceAnnouncements(): ServiceAnnouncement[] {
    if (!this.isDismissible) {
      return [];
    }
    return this.getTargetedServiceAnnouncements(this.context?.identifier)
      .filter(item => this.serviceAnnouncementService.isDismissed(item));
  }

  getLevelClass(level: number): string {
    // ---- Fall back to 1 for older or unexpected data
    return [1, 2, 3, 4].includes(level) ? `level-${level}` : 'level-1';
  }

  dismiss(item: ServiceAnnouncement): void {
    this.serviceAnnouncementService.dismiss(item);
  }

  restore(item: ServiceAnnouncement): void {
    this.serviceAnnouncementService.restore(item);
  }

  private getTargetedServiceAnnouncements(identifier: string): ServiceAnnouncement[] {
    return this.serviceAnnouncementService.getServiceAnnouncements().filter(item => {
      const targets = item.targets.split(',').map(target => target.trim());
      return targets.includes(identifier);
    });
  }
}
