import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRouteSnapshot, Data } from '@angular/router';

export class Utilities {
  public static lifetimeToString(lifetime: number): string {
    const hours: number = Math.floor(lifetime / 3600);
    const mins: number = Math.floor((lifetime % 3600) / 60);
    return `${(hours < 10) ? '0' + hours : hours}:${(mins < 10) ? '0' + mins : mins}`;
  }

  public static resetText(str: string): string {
    str = str.replace(new RegExp('<mark>', 'gi'), (match) => '');
    str = str.replace(new RegExp('</mark>', 'gi'), (match) => '');
    return str;
  }

  public static cleanText(str: string): string {
    str = this.resetText(str);
    return str.toLocaleLowerCase().trim();
  }

  public static getPageSizeOptions(dataSource, minUnitNumber): number[] {
    if (dataSource) {
      const unitNumbers = [];
      for (let i = 1; i < dataSource.data.length / minUnitNumber; i++) {
        unitNumbers.push(minUnitNumber * i);
      }
      unitNumbers.push(dataSource.data.length);
      return unitNumbers;
    }
    return [minUnitNumber];
  }

  static getDate(timestamp: number) {
    return timestamp ? new Date(timestamp).toISOString() : '-';
  }

  static getIsoToTimestamp(isoTime: string): number {
    return Math.floor(new Date(isoTime).getTime() / 1000);
  }

  static getTimeGap(timestamp: number, unit: string | null): number {

    const eventUtfTimestamp = new Date(timestamp).getTime();
    const todayUtfTimestamp = new Date().getTime();
    const offsetTimestamp = eventUtfTimestamp - todayUtfTimestamp;

    let duration;
    switch (unit) {
      case 'second':
        duration = 1000;
        break;
      case 'minute':
        duration = 1000 * 60;
        break;
      case 'hour':
        duration = 1000 * 60 * 60;
        break;
      case 'day':
        duration = 1000 * 60 * 60 * 24;
        break;
      default:
        duration = 1;
    }

    return Math.floor(offsetTimestamp / duration);
  }

  public static compare(a: number | string, b: number | string, isAsc: boolean) {
    return (a < b ? -1 : 1) * (isAsc ? 1 : -1);
  }

  public static parseJsonToSet(raw: string | null): Set<string> {
    try {
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) ? new Set<string>(parsed) : new Set<string>();
    } catch {
      return new Set<string>();
    }
  }

  public static getDeepestRouteData(route: ActivatedRouteSnapshot): Data {
    while (route.firstChild) {
      route = route.firstChild;
    }
    return route.data;
  }

  public static isExpiredTimestamp(ts: number | null | undefined): boolean {
    // unset means no expiry; without this, null would multiply to 0 and read as expired
    if (!ts) {
      return false;
    }
    return ts * 1000 < Date.now();
  }

  // Returns a case-insensitive matcher bound to the given labels,
  // so callers can write `has('terminal')` instead of repeating the comparison.
  // Both the stored labels and the query are compared case-insensitively.
  public static labelMatcher(labels: string[] = []): (label: string) => boolean {
    return (label: string) => labels.some(l => l.toLowerCase() === label.toLowerCase());
  }

  // A failure to connect at all arrives as status 0, and the ingress answers with an HTML error
  // page of its own when it cannot reach the API. Neither response comes from the API, so its
  // body must not be reported as an API error.
  // The optional access on headers is needed because not every value that reaches a catchError
  // is an HttpErrorResponse: the mock backend rejects with a plain object, and a throw from a
  // success handler arrives here too.
  public static isApiUnreachable(err: HttpErrorResponse): boolean {
    if ([0, 502, 503, 504].includes(err.status)
      || err.headers?.get('content-type')?.includes('text/html') === true) {
      return true;
    }
    // a body that could not be parsed as JSON arrives as {error: SyntaxError, text: '<html>...'},
    // which is how the error page looks when the ingress declares no content type of its own
    const body = typeof err.error === 'string' ? err.error : err.error?.text;
    return typeof body === 'string' && body.trim().startsWith('<');
  }

  // public static camelize(str: string): string {
  //   return str.replace(/-./g, x => x[1].toUpperCase());
  // }
}
