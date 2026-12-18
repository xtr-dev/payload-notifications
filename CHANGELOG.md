# Changelog

## [0.6.1](https://github.com/xtr-dev/payload-notifications/compare/v0.6.0...v0.6.1) - 2026-12-18

### Fixes
- keep the first readAt when a personal notification is marked read again ([#101](https://github.com/xtr-dev/payload-notifications/issues/101)) ([b27ee13](https://github.com/xtr-dev/payload-notifications/commit/b27ee13a6a1327b1f094acc1313ac9936de60a19))

### Other
- pin the upgrade test to the v1 tag of the shared workflows ([#100](https://github.com/xtr-dev/payload-notifications/issues/100)) ([17f097b](https://github.com/xtr-dev/payload-notifications/commit/17f097b80de5f0c0492097f6d091ee510b3dc6a7))
- run the shared upgrade test ([#99](https://github.com/xtr-dev/payload-notifications/issues/99)) ([ae907e6](https://github.com/xtr-dev/payload-notifications/commit/ae907e677f8deecf89bea0d584d2d1e5edd89aeb))
- say where unreadWhere in the channels example comes from ([#98](https://github.com/xtr-dev/payload-notifications/issues/98)) ([6df1988](https://github.com/xtr-dev/payload-notifications/commit/6df1988cfe645a5db80da584aa06dcfd36cb17dd))
- clearer wording after a full reading review ([#97](https://github.com/xtr-dev/payload-notifications/issues/97)) ([fdbc802](https://github.com/xtr-dev/payload-notifications/commit/fdbc80270aefba60178e56c671af3dafcd4f837b))
- plainer wording, shorter paragraphs, no contractions ([#96](https://github.com/xtr-dev/payload-notifications/issues/96)) ([1181fdf](https://github.com/xtr-dev/payload-notifications/commit/1181fdff335a94960655521d0e19d565b930d5a1))
- add a Works with section to the README ([#95](https://github.com/xtr-dev/payload-notifications/issues/95)) ([9f6112b](https://github.com/xtr-dev/payload-notifications/commit/9f6112be4476782e2a0a23252c28ae753b1e5325))
- link the Kiln live demo and move README detail into docs pages ([#94](https://github.com/xtr-dev/payload-notifications/issues/94)) ([353277e](https://github.com/xtr-dev/payload-notifications/commit/353277eec867e4ca98ec4ff697d68c35b23d243f))

## [0.6.0](https://github.com/xtr-dev/payload-notifications/compare/v0.5.1...v0.6.0) - 2026-12-14

### Breaking
- require Node.js ^22.23.5, ^24.22.3 or >=26.13.1 ([#89](https://github.com/xtr-dev/payload-notifications/issues/89)) ([707fe7a](https://github.com/xtr-dev/payload-notifications/commit/707fe7a0ecb99528bb4972abd824797845cc171b))

### Other
- name the 0.6.0 section in the upgrade guide ([#93](https://github.com/xtr-dev/payload-notifications/issues/93)) ([fce8a7a](https://github.com/xtr-dev/payload-notifications/commit/fce8a7a008d1ae29db733db9b56807550867a011))
- keep web-push on 3 until the plugin is adapted to web-push 4 ([#92](https://github.com/xtr-dev/payload-notifications/issues/92)) ([943e355](https://github.com/xtr-dev/payload-notifications/commit/943e355e0835589af5760d3f4c7d884bfcd7079e))
- **deps-dev:** bump @types/node from 22.20.7 to 22.20.8 in the development group across 1 directory ([#90](https://github.com/xtr-dev/payload-notifications/issues/90)) ([f05a603](https://github.com/xtr-dev/payload-notifications/commit/f05a60381cf979ae2f89bf87542c29efce646072))
- ignore majors that Dependabot cannot land yet ([#88](https://github.com/xtr-dev/payload-notifications/issues/88)) ([60047b4](https://github.com/xtr-dev/payload-notifications/commit/60047b42c70baa3dfcbb1d42bc455d6e72bc1afc))
- **deps-dev:** move to vitest 5, TypeScript 5.9.3 and current dev tools ([#87](https://github.com/xtr-dev/payload-notifications/issues/87)) ([86eb482](https://github.com/xtr-dev/payload-notifications/commit/86eb482d4fdddba18c3c128fba94732d0b56fe1a))
- **deps-dev:** bump the development group across 1 directory with 7 updates ([#83](https://github.com/xtr-dev/payload-notifications/issues/83)) ([ee15b30](https://github.com/xtr-dev/payload-notifications/commit/ee15b309e66d4d4229bd9a10a8a295c9fb8112b6))
- **deps:** bump the actions group across 1 directory with 3 updates ([#79](https://github.com/xtr-dev/payload-notifications/issues/79)) ([55592c5](https://github.com/xtr-dev/payload-notifications/commit/55592c5ba8883413a8062a4b2e1ec327150d10b7))
- leave Payload version updates out of Dependabot ([#81](https://github.com/xtr-dev/payload-notifications/issues/81)) ([be737f1](https://github.com/xtr-dev/payload-notifications/commit/be737f13a43c4838f875a9c823c681176b9b5bbd))
- **deps:** clear the open Dependabot alerts (development-only) ([#78](https://github.com/xtr-dev/payload-notifications/issues/78)) ([d1ed0dd](https://github.com/xtr-dev/payload-notifications/commit/d1ed0ddc8c4ecdc66ab176fb580ae978e158f645))
- limit the PR workflow's token, skip the review when its secret is absent, add Dependabot configuration ([#77](https://github.com/xtr-dev/payload-notifications/issues/77)) ([6bf3645](https://github.com/xtr-dev/payload-notifications/commit/6bf3645ffc147860e81ea3c353b2d7615b1e468c))

## [0.5.1](https://github.com/xtr-dev/payload-notifications/compare/v0.5.0...v0.5.1) - 2026-12-13

### Fixes
- make the admin descriptions of Recipient and Channel say what the plugin does ([#76](https://github.com/xtr-dev/payload-notifications/issues/76)) ([191b6f3](https://github.com/xtr-dev/payload-notifications/commit/191b6f3425b610cee0202bc8c973861da198863c))

## [0.5.0](https://github.com/xtr-dev/payload-notifications/compare/v0.4.2...v0.5.0) - 2026-12-12

### Breaking
- remove createPushSubscriptionsCollection and createPushNotificationEndpoints from /rsc ([#73](https://github.com/xtr-dev/payload-notifications/issues/73)) ([9ca77d2](https://github.com/xtr-dev/payload-notifications/commit/9ca77d28379fdc40f00237c104c957eeb5428f8c))

### Fixes
- stop publishing declaration maps that point at unpublished sources ([#74](https://github.com/xtr-dev/payload-notifications/issues/74)) ([2a81637](https://github.com/xtr-dev/payload-notifications/commit/2a81637e4f9193010272f655b9b0797a5fcdf6cf))

### Other
- name the 0.5.0 section in the upgrade guide ([#75](https://github.com/xtr-dev/payload-notifications/issues/75)) ([7555944](https://github.com/xtr-dev/payload-notifications/commit/7555944cb7e08447298f9c432ddca13a9f6e7e60))
- remove the template's example Playwright test and set the author to xtr.dev ([#72](https://github.com/xtr-dev/payload-notifications/issues/72)) ([5724adc](https://github.com/xtr-dev/payload-notifications/commit/5724adcb6e2c07bc2e0318126812ec98dd9458f2))
- add knip, drop unused devDependencies and a template leftover ([#71](https://github.com/xtr-dev/payload-notifications/issues/71)) ([9da115d](https://github.com/xtr-dev/payload-notifications/commit/9da115d9091617a1f2c63bd4984f1546cb0aad7f))
- fix forward references and two incomplete claims in the README ([#70](https://github.com/xtr-dev/payload-notifications/issues/70)) ([f6e8185](https://github.com/xtr-dev/payload-notifications/commit/f6e818502b46ce9145d060f7453286cc2f058971))
- link the docs badge to plugins.xtr.dev ([#69](https://github.com/xtr-dev/payload-notifications/issues/69)) ([667f84c](https://github.com/xtr-dev/payload-notifications/commit/667f84cb9c6c52a7353053a4302a0271deb026f5))

## [0.4.2](https://github.com/xtr-dev/payload-notifications/compare/v0.4.1...v0.4.2) - 2026-12-11

### Other
- add the MIT LICENSE file, copyright xtr.dev ([#68](https://github.com/xtr-dev/payload-notifications/issues/68)) ([daa4628](https://github.com/xtr-dev/payload-notifications/commit/daa462896a5e5e364bf9e2a5e562a221093714b5))
- title the README "Payload Notifications" ([#67](https://github.com/xtr-dev/payload-notifications/issues/67)) ([255eab2](https://github.com/xtr-dev/payload-notifications/commit/255eab22105937d4ca71c114845add4d0a58e5ba))
- README logo, badges and screenshots ([#66](https://github.com/xtr-dev/payload-notifications/issues/66)) ([1bcaf1e](https://github.com/xtr-dev/payload-notifications/commit/1bcaf1e2aeaff3a7a798a1aa7d2103e9525bc87f))
- README touch-ups from the confirming review ([#65](https://github.com/xtr-dev/payload-notifications/issues/65)) ([a7709ea](https://github.com/xtr-dev/payload-notifications/commit/a7709ea4f73f797206bad56655bd32007c67c3b6))

## [0.4.1](https://github.com/xtr-dev/payload-notifications/compare/v0.4.0...v0.4.1) - 2026-12-11

### Fixes
- delete read receipts before the notification so broadcasts with receipts can be deleted ([#63](https://github.com/xtr-dev/payload-notifications/issues/63)) ([4aa98ae](https://github.com/xtr-dev/payload-notifications/commit/4aa98ae067bbdc8cbab5f329a5c5b3392f5b1dd4))

### Other
- name the upgrade notes for 0.4.1 ([#64](https://github.com/xtr-dev/payload-notifications/issues/64)) ([3b1b964](https://github.com/xtr-dev/payload-notifications/commit/3b1b964447cc028cee184c20ddfe3c04c7898f61))
- third README pass from the line-by-line review ([#62](https://github.com/xtr-dev/payload-notifications/issues/62)) ([e1e12bf](https://github.com/xtr-dev/payload-notifications/commit/e1e12bfeca4b2450e66f9158dd5c02defc76fe5b))

## [0.4.0](https://github.com/xtr-dev/payload-notifications/compare/v0.3.1...v0.4.0) - 2026-12-11

### Fixes
- **push:** deliver pushes for notifications with a channel on Postgres and MongoDB ([#61](https://github.com/xtr-dev/payload-notifications/issues/61)) ([69c3176](https://github.com/xtr-dev/payload-notifications/commit/69c3176502be56a04376f42fa5c7d689256d907a))
- check the user's auth collection in access rules, add isAdmin, attach user clean-up to the default users collection ([#59](https://github.com/xtr-dev/payload-notifications/issues/59)) ([d320b3d](https://github.com/xtr-dev/payload-notifications/commit/d320b3d9a1356125dd8c9ca4e450b12b5b881814))

### Other
- second README pass, and move the upgrade notes to UPGRADING.md ([#60](https://github.com/xtr-dev/payload-notifications/issues/60)) ([d837d6f](https://github.com/xtr-dev/payload-notifications/commit/d837d6f41cbe57f858dc1a94b511a164029f6da4))

## [0.3.1](https://github.com/xtr-dev/payload-notifications/compare/v0.3.0...v0.3.1) - 2026-12-11

### Fixes
- **dev:** run the dev app under Turbopack again ([#55](https://github.com/xtr-dev/payload-notifications/issues/55)) ([3566e0b](https://github.com/xtr-dev/payload-notifications/commit/3566e0bf6aab54297023212ef4e3cae9826d05b5))

### Other
- rewrite the README and make the 0.2.0 audience backfill safe ([#58](https://github.com/xtr-dev/payload-notifications/issues/58)) ([604880a](https://github.com/xtr-dev/payload-notifications/commit/604880a3b35c28d92caf6c3537d971a18e17354e))
- ignore .next in ESLint and drop unused database devDependencies ([#57](https://github.com/xtr-dev/payload-notifications/issues/57)) ([7cb9b30](https://github.com/xtr-dev/payload-notifications/commit/7cb9b3084693532a9e1e9fd775ce93319712a86a))
- **deps:** override dev-only transitive dependencies with audit advisories ([#56](https://github.com/xtr-dev/payload-notifications/issues/56)) ([4c64ac0](https://github.com/xtr-dev/payload-notifications/commit/4c64ac0db23e2c171013395d4e51147a90909600))

## [0.3.0](https://github.com/xtr-dev/payload-notifications/compare/v0.2.1...v0.3.0) - 2026-11-27

### Breaking
- restrict recipient updates to read state and allowlisted fields ([#52](https://github.com/xtr-dev/payload-notifications/issues/52)) ([338fb97](https://github.com/xtr-dev/payload-notifications/commit/338fb9794d13d3fc12477edd8ee26bd17af78a5b))

### Features
- per-user channel subscriptions ([#53](https://github.com/xtr-dev/payload-notifications/issues/53)) ([f5bcec6](https://github.com/xtr-dev/payload-notifications/commit/f5bcec6d05219aabb70c232c8e2e2157a4e941e0))

### Other
- move the dev environment to Next 16 and vitest 4 ([#54](https://github.com/xtr-dev/payload-notifications/issues/54)) ([55ccb3e](https://github.com/xtr-dev/payload-notifications/commit/55ccb3e32842fd12e2d930f0cc501f21a7f3fc6a))
- replace the pre-release warning with a short v0.x note ([#51](https://github.com/xtr-dev/payload-notifications/issues/51)) ([84dd5d2](https://github.com/xtr-dev/payload-notifications/commit/84dd5d2ca14ff72181b1d5fb63ce016bc81895e7))

## [0.2.1](https://github.com/xtr-dev/payload-notifications/compare/v0.2.0...v0.2.1) - 2026-11-27

### Fixes
- **dev:** use the default push transformer in the dev app ([#50](https://github.com/xtr-dev/payload-notifications/issues/50)) ([d9869fe](https://github.com/xtr-dev/payload-notifications/commit/d9869fe4352924a51642e3032bda6264d3c93887))
- **push:** require auth on /track and validate its body ([#44](https://github.com/xtr-dev/payload-notifications/issues/44)) ([c33785e](https://github.com/xtr-dev/payload-notifications/commit/c33785eb466e70d4a4b0a90fc642a1aa70fb41a5))
- **dev:** fix module resolution and type errors in the dev app's typecheck ([#18](https://github.com/xtr-dev/payload-notifications/issues/18)) ([e7c7b31](https://github.com/xtr-dev/payload-notifications/commit/e7c7b31d8aeaae4226eaa180c69d4046c280b0ca))
- **client:** handle a rejected isSubscribed() check in usePushNotifications ([#19](https://github.com/xtr-dev/payload-notifications/issues/19)) ([f58f17d](https://github.com/xtr-dev/payload-notifications/commit/f58f17da1b5c52e738dc5129248d64761abf7f7e))
- **types:** move @types/web-push to dependencies so public types resolve ([#24](https://github.com/xtr-dev/payload-notifications/issues/24)) ([32ff188](https://github.com/xtr-dev/payload-notifications/commit/32ff188e7ff6c547bc554c824925510960070ad7))
- **package:** include WEBPUSH.md in the published package ([#26](https://github.com/xtr-dev/payload-notifications/issues/26)) ([d9d1ff3](https://github.com/xtr-dev/payload-notifications/commit/d9d1ff3666b64f22c0fc15cb4174f0bd186ab91a))

### Other
- run checks on pull requests ([#49](https://github.com/xtr-dev/payload-notifications/issues/49)) ([dc76b0e](https://github.com/xtr-dev/payload-notifications/commit/dc76b0e5eb5e10638f44b510987af9d1cd80a42d))
- fix lint errors ([#48](https://github.com/xtr-dev/payload-notifications/issues/48)) ([52ee55d](https://github.com/xtr-dev/payload-notifications/commit/52ee55d5d53d315939f8f7a7184a38c5f3b114c0))
- audit README and docs for accuracy and brevity ([#47](https://github.com/xtr-dev/payload-notifications/issues/47)) ([e42ed69](https://github.com/xtr-dev/payload-notifications/commit/e42ed69b4cdc85a4cf3516fc475d39535ca42d53))
- bump the dev Payload stack to 3.94.2 and refresh the lockfile ([#45](https://github.com/xtr-dev/payload-notifications/issues/45)) ([ddc6672](https://github.com/xtr-dev/payload-notifications/commit/ddc6672ea42e7112edaafe12c87d884f3ca50770))
- cover plugin defaults, host config preservation, the autoPush gate and push failures ([#43](https://github.com/xtr-dev/payload-notifications/issues/43)) ([9af876b](https://github.com/xtr-dev/payload-notifications/commit/9af876b4ce8e13c9ecbe3172fba7fb6aa1fa505f))
- replace the removed relationships API in the package description with channels ([#12](https://github.com/xtr-dev/payload-notifications/issues/12)) ([a03691a](https://github.com/xtr-dev/payload-notifications/commit/a03691a483da547491f8b25dc0a0ffbdbc303f3d))
- **build:** import each package subpath at runtime in the packed consumer check ([#25](https://github.com/xtr-dev/payload-notifications/issues/25)) ([fc2adb7](https://github.com/xtr-dev/payload-notifications/commit/fc2adb70fddac52eb3bd12453dc17f822bf83c62))

## [0.2.0](https://github.com/xtr-dev/payload-notifications/compare/v0.1.0...v0.2.0) - 2026-11-26

### Breaking
- **push:** link default pushes to a configurable URL and stop referencing icons the package doesn't ship ([#41](https://github.com/xtr-dev/payload-notifications/issues/41)) ([f116ef2](https://github.com/xtr-dev/payload-notifications/commit/f116ef26bc3a50bd245a53c5ae26b0b7fe0409f3))
- **access:** store an explicit audience, scope read/create access, and track broadcast reads per user ([#40](https://github.com/xtr-dev/payload-notifications/issues/40)) ([ed1a13c](https://github.com/xtr-dev/payload-notifications/commit/ed1a13c165ef9b2920c67f45a50c32d76329fe07))

### Fixes
- **push:** extract text from Lexical rich text for the default push body ([#42](https://github.com/xtr-dev/payload-notifications/issues/42)) ([936ec9b](https://github.com/xtr-dev/payload-notifications/commit/936ec9bbf3a007f1acd2f36661066f6fddbf8dc0))

## [0.1.0] - 2026-11-25

### Breaking
- **access:** scope notification update access and limit non-admins to read flags ([#11](https://github.com/xtr-dev/payload-notifications/issues/11)) ([0f77c56](https://github.com/xtr-dev/payload-notifications/commit/0f77c563d1ee557cfb3eac0e082a04eb2d1b6c6f))

### Fixes
- **push:** register the /track endpoint and stop documenting /send and /test ([#17](https://github.com/xtr-dev/payload-notifications/issues/17)) ([324151c](https://github.com/xtr-dev/payload-notifications/commit/324151c37ab7cf45ca9c194b9ae75a23e7dea061))
- make push-subscriptions admin-only while web push is disabled ([daed0e9](https://github.com/xtr-dev/payload-notifications/commit/daed0e90ba8135139b748d4f9c93c4d42a818eb5))
- ship a classic plain-JS service worker with configurable icon/badge ([31dd1e0](https://github.com/xtr-dev/payload-notifications/commit/31dd1e0bde1dc1697ff975f09e9b35653c0e9d18))
- always register the push-subscriptions collection ([6b2a869](https://github.com/xtr-dev/payload-notifications/commit/6b2a869d5783f143593477968620ecfbabf9b644))
- reject subscribe when the endpoint belongs to another user ([2e5c642](https://github.com/xtr-dev/payload-notifications/commit/2e5c6428a1fd2536c10c14a76224efc6b03dec72))
- bind push-subscription user to requester; bump to 0.0.6 ([43afe11](https://github.com/xtr-dev/payload-notifications/commit/43afe11781fd3660f27a33934db026f511da5fc4))
- scope push-subscriptions read/update/delete access to owner ([7479377](https://github.com/xtr-dev/payload-notifications/commit/7479377e2319f99fa56a8bca04b6f55b15d96c5d))
- add NodeNext consumer type-check, fix root-entry extensionless imports ([90d0fbe](https://github.com/xtr-dev/payload-notifications/commit/90d0fbe68e5fa718831db6fa23e5dcd4de1d12b1))
- wire published-exports/unit tests into CI, fix type-only import extensions ([3ff443d](https://github.com/xtr-dev/payload-notifications/commit/3ff443d47426a0e03dfeae876819c1e95970c00e))
- make rsc export ESM-compatible ([8bda484](https://github.com/xtr-dev/payload-notifications/commit/8bda48489dad03eb974cae12601fd7bc9a382347))
- make client hook ESM-compatible ([160e4ea](https://github.com/xtr-dev/payload-notifications/commit/160e4eac8be69d060bbfcf06bbacde2083503588))
- emit browser-valid service worker code ([f3462e9](https://github.com/xtr-dev/payload-notifications/commit/f3462e97e7e8644af9a12ad915b4581f22fefa5d))

### Other
- release through the shared workflow with xtr-dev/changelog ([#39](https://github.com/xtr-dev/payload-notifications/issues/39)) ([8aacdea](https://github.com/xtr-dev/payload-notifications/commit/8aacdea7df9dafb45594ad984026cbba1f45e8e4))
- verify dist/sw.js is a classic worker in test:published-exports ([f348cd7](https://github.com/xtr-dev/payload-notifications/commit/f348cd736832988100f58bf8062b0abfa845b9b6))
- run tests and build on every push to main, not only on a release ([f722ecf](https://github.com/xtr-dev/payload-notifications/commit/f722ecf03ba81413df438a2f2c1d3b57a3b2264c))
- check the version only when a PR releases ([cd5487b](https://github.com/xtr-dev/payload-notifications/commit/cd5487bbd8d7eac3f809d7327ad3841ba394b199))
- Fix CLAUDE.md build process claim to match ESM-only build ([8def46f](https://github.com/xtr-dev/payload-notifications/commit/8def46fde60e43a27eac550980987338af0c96cb))
- cover unsubscribe endpoint's auth/ownership behavior ([da55edf](https://github.com/xtr-dev/payload-notifications/commit/da55edf5524ae6325f5fa9b04afb9a85a6fec6fb))
- add contract test for serviceWorkerCode classic-script shape ([fea3557](https://github.com/xtr-dev/payload-notifications/commit/fea35574f5836494e6d807e5e3f9620527eb5c8e))
- fix unrunnable WEBPUSH/README samples flagged in review ([8dc1d38](https://github.com/xtr-dev/payload-notifications/commit/8dc1d380222583ea68dca951a279d48e17de723f))
- fix basic plugin usage example ([d04090d](https://github.com/xtr-dev/payload-notifications/commit/d04090d2255f3dad9d723cfc80ac006dce609783))
- fix stale attachments/relationship claims in README, WEBPUSH, dev docs ([7b683c8](https://github.com/xtr-dev/payload-notifications/commit/7b683c8abc87b42e793fee5f4419483306304fb3))
- fix remaining stale relationship-system claims in CLAUDE.md ([36f1828](https://github.com/xtr-dev/payload-notifications/commit/36f1828231b77c8cf1ebb3f45f9cc7a7d417fb93))
- update plugin architecture guide ([d5837e6](https://github.com/xtr-dev/payload-notifications/commit/d5837e68aa3115cfc615b1aafc636991beeecf0f))
