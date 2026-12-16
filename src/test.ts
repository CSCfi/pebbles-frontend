// This file is required by karma.conf.js and loads recursively all the .spec and framework files

import 'zone.js/testing';
import { NgModule, provideZoneChangeDetection } from '@angular/core';
import { getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { MockInterceptorOptions } from './app/interceptors/mock.interceptor';

// TestBed is zoneless by default; keep zone to match the app.
@NgModule({providers: [provideZoneChangeDetection()]})
class ZoneTestingModule {
}

// First, initialize the Angular testing environment.
getTestBed().initTestEnvironment(
  [BrowserTestingModule, ZoneTestingModule],
  platformBrowserTesting()
);

// turn authentication off in the mock backend for unit tests
MockInterceptorOptions.AUTHENTICATION_ENABLED = false;
