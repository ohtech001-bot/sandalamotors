// Optional capabilities checked at runtime on supported browsers.
interface Navigator {
  readonly deviceMemory?: number
  readonly standalone?: boolean
}
type InstallChoice = { outcome: 'accepted' | 'dismissed' }
interface Window {
  sandalaPrompt?: Event & {
    prompt(): Promise<InstallChoice | void>
    userChoice: Promise<InstallChoice>
  }
  sandalaAdded?: boolean
  readonly webkitAudioContext?: typeof AudioContext
  readonly DeviceOrientationEvent: typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<PermissionState>
  }
}
