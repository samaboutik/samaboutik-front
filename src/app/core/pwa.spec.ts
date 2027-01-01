import { TestBed } from '@angular/core/testing';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { PwaService } from './pwa';

describe('PwaService', () => {
  const versions = new Subject<VersionEvent>();
  const sw = {
    isEnabled: true,
    versionUpdates: versions.asObservable(),
    unrecoverable: new Subject<unknown>().asObservable(),
    checkForUpdate: vi.fn(() => Promise.resolve(false)),
    activateUpdate: vi.fn(() => Promise.resolve(true)),
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [{ provide: SwUpdate, useValue: sw }] });
  });

  it('annonce une nouvelle version quand elle est prête', () => {
    const pwa = TestBed.inject(PwaService);
    expect(pwa.nouvelleVersion()).toBe(false);

    versions.next({ type: 'VERSION_READY', currentVersion: { hash: 'a' }, latestVersion: { hash: 'b' } });

    expect(pwa.nouvelleVersion()).toBe(true);
  });

  it('garde l’invitation du navigateur et l’ouvre quand on touche Installer', async () => {
    const pwa = TestBed.inject(PwaService);
    const prompt = vi.fn(() => Promise.resolve());
    const invitation = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    });

    window.dispatchEvent(invitation);
    expect(invitation.defaultPrevented).toBe(true);
    expect(pwa.installable()).toBe(true);

    await pwa.installer();
    expect(prompt).toHaveBeenCalled();
    expect(pwa.installable()).toBe(false);
  });

  it('« Plus tard » masque l’invitation, même à la prochaine ouverture', () => {
    TestBed.inject(PwaService).masquerInstallation();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: SwUpdate, useValue: sw }] });

    expect(TestBed.inject(PwaService).installationMasquee()).toBe(true);
  });
});
