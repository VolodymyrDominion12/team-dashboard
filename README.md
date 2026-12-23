# Team dashboard — DSH bundle

Локальний DSH-плагін для командної SDD-розробки: бере ролі, ланцюжки моделей і папки
специфікацій із `.dsh/team.yml`, команди/тести з `.dsh/team-commands.yml`, знаходить цілі
Makefile, показує все на сторінці **Team** у лівому сайдбарі, додає read-only сторінку
**AI Pipeline** з етапами G0–G5 і дає агенту інструменти `team_roles`, `team_spawn`,
`team_run`, `team_commands` і `team_command`.

Цільова версія DSH — `0.3.0-rc.3` (профіль `web`). Нових npm-залежностей немає;
усе працює на нативних сервісах DSH (`ctx.tools`, `ctx.subagents`, `ctx.llm`,
`ctx.webServer`, `ctx.workspaceRegistry`, опційно `ctx.shell`) і Node.js.

## Що робить

- **Сторінка Team**: показує для вибраного workspace шлях до `.dsh/team.yml`,
  `defaultRole`, ролі, ланцюжки моделей, шляхи до промптів, попередження про
  заборонений маршрут чи недоступний промпт, список знайдених специфікацій і
  прогрес `tasks.md`, а також секцію **Commands** з налаштованими командами й
  цілями Makefile. Власник може редагувати ланцюжок моделей ролі й запускати
  команди прямо на сторінці; решта полів лишається в YAML.
- **AI Pipeline (read-only)**: окрема сторінка сайдбара з задачами зі `specs.roots` і
  `tasks/`, етапами G0–G5, режимом, останніми вердиктами рев'ю/тестів, наступним кроком,
  попередженнями, прогресом `tasks.md` і безпечним текстовим переглядом файлів.
- **`team_roles`**: список ролей поточного проєкту з ланцюжками моделей.
- **`team_spawn`**: запускає керованого субагента як роль на першому дозволеному
  маршруті; повертає ім'я одразу, фінальна відповідь приходить completion notice.
- **`team_run`**: виконує роль до завершення через `ctx.subagents` і повертає
  фінальний текст із переліком спроб. Якщо провайдер віддає помилку ліміту/квоти/
  авторизації/транспорту/доступності моделі, пробується наступний дозволений
  маршрут із ланцюжка ролі.
- **`team_commands` / `team_command`**: список і запуск команд із
  `.dsh/team-commands.yml`; результат містить статус, exit code, тривалість і
  обмежений stdout/stderr.
- **Команди й Makefile**: один активний запуск на workspace, Run/Stop, таймаут,
  обмежений вивід і прогрес; цілі Makefile знаходяться за описами `##`.
- **Специфікації**: сканує папки з `specs.roots` (типово `specs`) і повертає
  `spec.md` у директоріях, markdown із frontmatter (`status`/`id`/`slug`), статус,
  категорію та прогрес чекбоксів у сусідньому `tasks.md`.

Сторінка показує вибраний workspace, тоді як tool'и читають робочу директорію
поточної сесії; якщо сесія змінила каталог (наприклад, worktree), конфігурації
можуть відрізнятися. Для команд це також означає різні lock-и: Stop зі сторінки не
зупинить запуск агента в іншому канонічному каталозі.

## Конфігурація проєкту

Файл лежить у корені проєкту: `<project>/.dsh/team.yml`.

```yaml
version: 2
defaultRole: author
specs:
  roots: [specs]          # де шукати специфікації; [] — вимкнути скан
roles:
  author:
    description: "Пише зміни за спекою."
    prompt: agents/roles/author.md
    models: [{ provider: deepseek-official, model: deepseek-flash }]
  reviewer:
    description: "Рев'ює diff."
    prompt: agents/roles/reviewer.md
    models: [
      { provider: deepseek-official, model: deepseek-flash, reasoningEffort: high },
      { provider: other-provider, model: fallback-model }
    ]
```

- `models` — впорядкований ланцюжок: перший елемент основний, наступні резервні.
  Порожній/відсутній ланцюжок означає default subagent route або модель батька.
- Для сумісності v1 `model: { provider, model }` читається як один елемент `models`.
- Ставити обидва поля `model` і `models` одночасно не можна.
- Підтримується свідомо мала підмножина YAML: block-мапи, скаляри в лапках або без,
  flow-масиви/мапи (`[a, b]`, `{ provider: x, model: y }`). Послідовності (`- ...`),
  якорі, теги й багаторядкові скаляри відхиляються з номером рядка.
- Після редагування з UI файл переписується у канонічному вигляді (v2) без коментарів.

Обмеження: файл ≤ 256 KiB; імена ролей — `^[A-Za-z0-9][A-Za-z0-9_-]*$`;
`prompt` — відносний шлях у межах workspace; промпт ≤ 128 KiB; `specs.roots` —
відносні шляхи в межах workspace; symlink назовні workspace ігнорується. Секрети
й ключі в цьому файлі не зберігайте.

## Моделі

Каталог моделей сторінка тягне з DSH (`ctx.llm.listProviders()` / `listModels()`), а
не з хардкоду. Щоб роль могла використати маршрут із власного `models`, він має бути
дозволений у **Plugins → Subagent → Model selection** (`subagent-model-selection`).
Якщо селектор вимкнено або відсутній, власний маршрут ролі допускається лише тоді,
коли збігається з поточним маршрутом батьківського агента. Плагін **не змінює**
глобальні дозволи автоматично; заборонені маршрути пропускаються з попередженням.

Роль без `models` отримує default subagent route (якщо його налаштовано) незалежно
від перемикача `enabled`, а якщо його немає — модель батьківського агента.

Проведення fallback: DSH фіксує модель на кроці й не має вбудованого переходу між
провайдерами (штатний retry повторює той самий маршрут). Тому `team_run` сам
виконує спроби й переходить до наступного дозволеного маршруту при кодах
`RATE_LIMIT`, `QUOTA`, `ACCOUNT_QUOTA`, `AUTH`, `MISSING_CREDENTIAL`, `SERVER`,
`TIMEOUT`, `TRANSPORT`, `STREAM_CLOSED`, `NO_ADAPTER`, `UNKNOWN_MODEL`,
`MODEL_UNSUPPORTED`, `PI_AI_ERROR`, `EMPTY_RESPONSE`, `MALFORMED_RESPONSE`,
`INVALID_RESPONSE` та `HTTP_429`/`HTTP_5xx`. Кожна спроба лишається в session log
свого child-агента; `team_run` повертає перелік спроб. Це працює для рольових
запусків через плагін, а не для звичайного чату.

## Специфікації

Сканер шукає:
- `spec.md` у директорії (запис типу `spec`);
- markdown-файли з YAML-frontmatter, де є `status`, `id` або `slug` (запис типу `file`);
- статус/категорію з frontmatter і прогрес чекбоксів `- [x]`/`- [ ]`/`- [~]` у сусідньому
  `tasks.md` (лише для `spec.md`).

Службові теки (`_tools`, `templates`, `adr`, `node_modules`, приховані) та файли
`README.md`, `INDEX.md`, `plan.md`, `tasks.md` ігноруються. Сканування обмежене
глибиною 4, 2000 директоріями та 200 специфікаціями; шляхи поза workspace не
читаються. Зміни в конфігу діють після оновлення сторінки.

## AI Pipeline (read-only)

Сторінка **AI Pipeline** в лівому сайдбарі (окремий main-слот) показує задачу як конвеєр:

- знаходить чотиризначні спеки (`specs/NNNN-slug/spec.md` і quick-spec `specs/NNNN-slug.md`)
  у валідних `specs.roots`; тікети з `tasks/`, для яких немає спеки, теж додаються;
- бере `ticket`, `title`, `status`, `category`, `risk` із frontmatter, режим — із
  `tasks/<KEY>-team/input.md`, останні вердикти — з `review.md` і `test-report.md`
  (`Раунд N … Вердикт: …`), прогрес — із `tasks.md`;
- обчислює етап `G0`–`G5`/`—`/`?` за статусом спеки й вердиктами, як у старому dashboard:
  `draft`/`review` → G1, `approved` → G2, `in-progress` → G3 (з verdict-логікою для G4),
  `implemented` → G5; ticket-only із режимом → G0 (`research-ready`, якщо є `research.md`);
- виявляє `research.md` у теці спеки або `tasks/<KEY>-team/` (`hasResearch`) і додає його у список файлів;
- показує код наступного кроку, клікабельні фільтри за картками етапів (включно з `—`/`?`), попередження (незакриті задачі на G4, різні раунди рев'ю/
  тестів, кілька спек одного тікета) і список файлів задачі.

API (owner-only, лише читання):

- `GET /dsh-team-dashboard/pipeline?workspaceId=<id>` — задачі, roots, `configState`,
  `configErrors`, `errors`. Якщо `.dsh/team.yml` немає або невалідний, використовується
  типовий root `specs`; помилки конфігу повертаються окремо.
- `GET /dsh-team-dashboard/pipeline/file?workspaceId=<id>&path=<relative>` — текстовий
  preview до 200 KiB. Дозволені лише файли під `specs.roots` і `tasks/`; заборонені
  `runs/`, вихід із workspace, symlink назовні та бінарні файли.
- `POST /dsh-team-dashboard/pipeline/intake` — створення `tasks/<KEY>-team/input.md`
  (режими `solo`/`solo-test`/`review`/`full`, типи `auto`/`bug`/`feature`, галочки
  глибокого дослідження й звіту; без перезапису наявного `input.md`).
- `POST /dsh-team-dashboard/pipeline/attachments` — по одному файлу вкладення (≤ 14 MiB
  JSON, base64; до 20 файлів, ≤ 10 MiB кожен, ≤ 40 MiB сумарно у `tasks/<KEY>-team/attachments/`;
  `.docx`/`.xlsx` зберігаються без автовитягу тексту).
- `POST /dsh-team-dashboard/pipeline/run`, `GET /dsh-team-dashboard/pipeline/runs`,
  `POST /dsh-team-dashboard/pipeline/runs/stop` — запуск `research`/`author`/обраної ролі
  через `ctx.agents` + `runRoleAttempts` (до 3 активних прогонів і 1 `author` на workspace),
  bounded summary без відкриття `runs/` у `/pipeline/file`, запис `tasks/<KEY>-team/research.md`
  після успішного `research`.

Обмеження: у цій версії немає Git-операцій/Pull Requests, звіту `reporter`, перегляду коду
за `шлях:рядок`, метрик вартості й Docker/`make run` devserver. Вміст файлів і вкладень може
містити ПДн/секрети — UI попереджає замаскувати їх перед завантаженням, доступ owner-only,
вміст не логується в Host-логи, а в промптах описи/вкладення явно ізольовані як дані.

## Команди, тести й Makefile

Окремий необов'язковий файл `<project>/.dsh/team-commands.yml` (v1):

```yaml
version: 1
commands:
  verify:
    label: "Guardrails"
    group: check          # test | check | infra (типово check)
    command: "make verify"
    timeoutMs: 180000     # 1000..3600000, типово 120000
    description: "Статичні перевірки."
  scoring-tests:
    label: "Scoring matrix"
    group: test
    command: "make scoring-tests"
    timeoutMs: 600000
  infra-status:
    label: "Infra status"
    group: infra
    command: "make infra-status"
```

- Команди виконуються через `ctx.shell` у корені workspace; один активний запуск на
  workspace, кнопка **Stop**, таймаут і обмежений вивід (stdout до 128 KiB; spill-файл
  показується, якщо shell його створив).
- Команди доступні агенту через `team_commands` (список) і `team_command({ id })`.
  Make-цілі можна запускати лише власником у UI (з підтвердженням); агент їх не запускає.
- Makefile (`GNUmakefile`, `makefile` або `Makefile`) читається лише для пошуку публічних
  цілей із описом `##`; виконується `make --no-print-directory <target>`. До 200 цілей;
  приватні/шаблонні/без опису не показуються. Автоматичного запуску при відкритті сторінки
  немає. Типовий таймаут Make-цілі — 120000 мс; для довших перевірок додайте команду в
  `.dsh/team-commands.yml` із більшим `timeoutMs`. Підтвердження Make-цілі — лише
  UI-запобіжник; власник може виконати її прямим POST.
- Запуск може бути зупинений власником або скасований разом із викликом агента. Якщо
  `ctx.shell` недоступний, команди видно, але запуск повертає помилку; Team v2 працює далі.
- Sandbox-політика виконавця не обходиться: `sandbox.denied`, `timedOut`/`aborted`/`stopped`
  і фактичний `timeoutMs` повертаються в результаті.
- **Обережно:** команди можуть виводити секрети або ПДн. Вивід не логується плагіном, але
  tool-результат потрапляє в session log агента; запускайте лише довірені команди й
  перевіряйте Makefile.

Обмеження: файл команд ≤ 128 KiB, імена команд — `^[A-Za-z0-9][A-Za-z0-9_.-]*$`;
Makefile ≤ 256 KiB; історія запусків не зберігається після перезапуску Host, стрімінгу
виводу немає. Поки сторінка бачить активний запуск, вона періодично оновлює стан; при
поверненні фокуса список команд теж оновлюється.

## Межі v4

- Немає повного паритету старого `dashboard/`: Docker/порти, PR, metrics, git-ops, intake,
  звіти й керування довгоживучим `make run`.
- Немає стрімінгового виводу, історії запусків і довгоживучих фонових команд.
- AI Pipeline поки лише читає стан: немає запусків агентів, конвеєра/G0–G5-гейтів, Agent Teams,
  черги задач і автоматичних рев'ю-циклів.
- Роль отримує промпт і модель, але не власний allowlist інструментів.
- Плагін читає файли в межах workspace, а POST від owner переписує `.dsh/team.yml`
  у канонічному вигляді (коментарі втрачаються) або виконує команди; дані показує лише
  автентифікованому owner. Вміст промптів/спек не логується.
- Зміни конфігурації діють для нових субагентів; поточний крок агента зберігає
  свою модель.

## Розробка й перевірка

```bash
for f in index.js client.js lib/team-config.js lib/spec-scan.js lib/role-run.js \
  lib/commands-config.js lib/makefile.js lib/command-center.js lib/pipeline.js; do
  node --check "$f"
done
node --test tests/*.test.js
```

Встановлення в профіль — через **Plugins → Add plugin** (локальна директорія
`team-dashboard`) або `plugin_manager` з `action: install_bundle`.
Після встановлення сторінки **Team** і **AI Pipeline** з'являються в лівому сайдбарі; нові
tool'и доступні агентам на наступному кроці.

### Встановлення з GitHub

Плагін живе в окремому репозиторії `https://github.com/VolodymyrDominion12/team-dashboard`.
Його можна встановити через **Plugins → Add plugin** або CLI (`dsh plugin --profile web add ...`),
вказавши Git-посилання з повним 40-символьним SHA коміту:

```text
git+https://github.com/VolodymyrDominion12/team-dashboard.git#<40-char-commit-sha>
```

Команда для отримання SHA: `git rev-parse HEAD`. Для відтворюваного оновлення Plugin Manager
очікує повний commit, а не назву гілки. Пакет декларує `engines.dsh: "^0.3.0-rc.3"`.

## Локалізація

Сторінка використовує locale-сервіс DSH: `en`, `zh`, `ru` та доданий плагіном
пакет `uk` (Українська). Meta-описи лежать у `locale/{en,uk,ru,zh}.json`.
