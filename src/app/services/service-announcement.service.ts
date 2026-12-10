import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { buildConfiguration } from '../../environments/environment';
import { ServiceAnnouncement } from '../models/service-announcement';
import { Utilities } from '../utilities';

@Injectable({
  providedIn: 'root'
})
export class ServiceAnnouncementService {
  private http = inject(HttpClient);
  private serviceAnnouncements: ServiceAnnouncement[] = [];

  static readonly DISMISSED_STORAGE_KEY = 'dismissed_service_announcements';
  private dismissedKeys = this.loadDismissedKeys();

  getServiceAnnouncements(): ServiceAnnouncement[] {
    return this.serviceAnnouncements;
  }

  dismiss(item: ServiceAnnouncement): void {
    this.updateDismissedKeys(keys => keys.add(this.getDismissedKey(item)));
  }

  restore(item: ServiceAnnouncement): void {
    this.updateDismissedKeys(keys => keys.delete(this.getDismissedKey(item)));
  }

  isDismissed(item: ServiceAnnouncement): boolean {
    return item.is_dismissible && this.dismissedKeys.has(this.getDismissedKey(item));
  }

  // ---- Include updated_at so an updated announcement is shown again
  private getDismissedKey(item: ServiceAnnouncement): string {
    return `${item.id}:${item.updated_at}`;
  }

  fetchPublicServiceAnnouncements(): Observable<ServiceAnnouncement[]> {
    const url = `${buildConfiguration.apiUrl}/service_announcements_public`;
    return this.http.get<ServiceAnnouncement[]>(url).pipe(
      map(resp => {
        this.serviceAnnouncements = resp.filter(item => item.is_enabled);
        return this.serviceAnnouncements;
      })
    );
  }

  private loadDismissedKeys(): Set<string> {
    return Utilities.parseJsonToSet(
      localStorage.getItem(ServiceAnnouncementService.DISMISSED_STORAGE_KEY)
    );
  }

  // ---- Re-read first so changes saved by other tabs are not overwritten
  private updateDismissedKeys(change: (keys: Set<string>) => void): void {
    this.dismissedKeys = this.loadDismissedKeys();
    change(this.dismissedKeys);
    localStorage.setItem(
      ServiceAnnouncementService.DISMISSED_STORAGE_KEY,
      JSON.stringify([...this.dismissedKeys])
    );
  }

  fetchServiceAnnouncements(): Observable<ServiceAnnouncement[]> {
    const url = `${buildConfiguration.apiUrl}/service_announcements`;
    return this.http.get<ServiceAnnouncement[]>(url).pipe(
      map(resp => {
        this.serviceAnnouncements = resp.filter(item => item.is_enabled);
        this.pruneDismissedKeys();
        return this.serviceAnnouncements;
      })
    );
  }

  // ---- Drop keys of announcements that were edited, disabled or deleted
  private pruneDismissedKeys(): void {
    const currentKeys = new Set(this.serviceAnnouncements.map(item => this.getDismissedKey(item)));
    this.updateDismissedKeys(keys => {
      keys.forEach(key => {
        if (!currentKeys.has(key)) {
          keys.delete(key);
        }
      });
    });
  }
}
