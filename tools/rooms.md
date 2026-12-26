# السباق مع الأصدقاء

تستخدم غرف صندلة خادماً واحداً للعبة والسباق. يحتاج اللعب الفردي إلى المتصفح فقط. تحتاج غرف الأصدقاء إلى خادم يعمل ويمكن لجميع المشاركين الوصول إلى عنوانه. لا ينشئ ملف HTML المستقل أو رفع مجلد `dist` إلى استضافة ثابتة هذا الخادم.

## تشغيل نسخة الغرف

تتطلب هذه النسخة Node.js 24 حديثًا. فك ضغط حزمة الغرف في مجلد مستقل ثم افتح نافذة أوامر في ذلك المجلد وشغّل الأمر التالي.

```sh
node server.mjs
```

افتح [اللعبة المحلية](http://127.0.0.1:4238/) في نافذتين لتجربتها. اختر سباق الأصدقاء، ثم اختر دراجتك والحلبة وأنشئ الغرفة. افتح اللعبة من العنوان نفسه في نافذة أخرى، وأدخل الرمز المكوّن من ستة أرقام. يبدأ المضيف السباق بعد وصول اللاعبين. يمكنك إيقاف الخادم باستخدام Ctrl + C. تُحذف الغرف عند إغلاقه.

في حال استخدام نسخة المصدر الكاملة، ثبّت الاعتماديات وابنِ اللعبة أولاً.

```sh
npm ci
npm run build
node server.mjs
```

## الاتصال

- يستخدم الخادم افتراضيًا العنوان المحلي `127.0.0.1` والمنفذ `4238`. يمكن ضبطهما بمتغيرَي البيئة `HOST` و`PORT`. العنوان المحلي متاح على الجهاز نفسه فقط.
- للعب على الإنترنت يحتاج المشغّل إلى استضافة تدعم عملية Node.js مستمرة وعنوان HTTPS مشترك. يُضبط `PUBLIC_ORIGIN` على أصل هذا العنوان، مثل `https://game.example.org` دون مسار. يُمرَّر الموقع ومسار `/api/rooms` إلى العملية نفسها. لم تُوفَّر خدمة استضافة أو عنوان عام ضمن هذه النسخة.
- لا توجد حسابات أو دردشة أو قائمة غرف عامة. شارك رمز الدخول فقط مع المشاركين المدعوين. احتفظ بالصفحة مفتوحة إذا انقطع الاتصال مؤقتًا، لأن إعادة تحميلها تمحو بيانات العودة إلى مقعدك.

## Operator notes

Run one Node.js 24 process per game origin. The process reads the built game at startup. Build before launch and restart after replacing the build. The room server shares its physics, bike table and circuits with the client build. Keep both halves at the same revision. No database or external room provider is used.

For remote clients, terminate TLS at an operator-controlled proxy, set `PUBLIC_ORIGIN` explicitly, route both the web root and `/api/rooms` to the same process, and preserve the browser's Origin header. The backend listens on loopback by default. Never cache the room API, log request or response bodies, or publish the source tree as a static root. Apply per-client request limits at the upstream proxy. It should allow for roughly twenty small input requests per second per active rider. A shared proxy presents a single network address to Node. In-process checks ignore forwarding headers. A game only needs the browser and this one service. No room survives a process restart. Multi-instance routing and public matchmaking are outside the scope of this build.

### Protocol

- GET `/api/rooms` reports the protocol version and capacity. All player operations use same-origin JSON POST to the same path. The response includes an increasing revision, the member's current index, the host's index, the circuit, room state, server times, aliases and a fixed grid once the race starts.
- `create` takes a track and stock bike ID. `join` takes a room code and bike ID. Each issues one private seat token to its caller. This token stays in memory, outside URLs, saved game data and public snapshots. All later operations require that token and the code. The code admits new guests while the lobby is open. Anyone holding it may take a vacant seat.
- `sync` carries a strictly increasing sequence and optional turn, gas, brake, boost, trick and reset controls. Stale packets cannot override newer inputs. The client interpolates between snapshots. A disconnected player coasts after half a second without new input. Only the server advances the 100 Hz simulation, checkpoints, collisions, finish times and common deadline. No client-submitted finish, position, tuning or cash value is accepted. Local bike ownership is a browser preference. The service offers stock configurations without verifying local purchases.
- Only the host can issue `start` to lock a lobby with two to eight online riders. Lobbies expire after 15 minutes. After five seconds without contact a member appears offline. After 25 seconds without contact a lobby seat is removed and the first remaining rider becomes the host. The race roster stays fixed after start. Explicit `leave` revokes the seat immediately. A temporary disconnect can resume through authenticated sync until the room closes. Race time is capped at three minutes, with a 30-second finish window after the first arrival. The server retains results for up to two minutes.
- Requests are limited to 1 KiB. Each rider gets a burst allowance of 40 updates replenished at 35 per second. The service limits room creation, admissions and failed membership requests with a temporary per-address budget. Idle budget entries expire after about one minute. Up to 64 rooms may exist in memory. These safeguards are resource bounds. No public load or capacity testing has been conducted.

### Checks

From the source project with a current build run `node --test tools/test_rooms.mjs`. The integration suite binds ephemeral loopback ports only. It covers the static root, room privacy, invalid controls, host migration, expiry, stale messages, disconnect and recovery, a full eight-rider assisted lap with a controlled test clock and a live production countdown. These checks do not measure internet latency or cross-region stability.
