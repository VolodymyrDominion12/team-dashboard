/* Browser half of the Team dashboard: sidebar entry and read-only Team page. */
window.__ModuleLoader__.load({
  id: '@local/dsh-team-dashboard',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const PANEL_ID = 'team-dashboard'
    const PIPELINE_PANEL_ID = 'team-pipeline'
    const NS = 'teamDashboard'

    const en = {
      panel: 'Team',
      title: 'Team roles',
      subtitle: 'Roles, model chains, specs and commands for the selected project.',
      workspace: 'Workspace',
      configFile: 'Config file',
      refresh: 'Refresh',
      loading: 'Loading…',
      noWorkspaces: 'No workspaces yet. Open a project workspace, then refresh this page.',
      missingConfig: 'No .dsh/team.yml in this project.',
      missingHint: 'Create .dsh/team.yml in the project root to define roles. This page is read-only; edit the file in your editor.',
      invalidConfig: 'The team config could not be used.',
      loadFailed: 'Could not load team data',
      retry: 'Retry',
      defaultRole: 'Default role',
      defaultBadge: 'Default',
      model: 'Model',
      inheritModel: 'No model configured (uses the DSH subagent default or inherits the parent model)',
      defaultSubagentModel: 'default subagent route',
      parentModel: "Inherits the parent session's model",
      modelNotAllowed: 'This model route is not allowed for subagents. Enable it in Plugins → Subagent → Model selection.',
      modelSelectionOff: "Subagent model selection is disabled; this route works only if it matches the parent session's model.",
      promptMissing: 'Prompt file is unavailable',
      selectionSettingsError: 'Model selection settings could not be read',
      prompt: 'Prompt file',
      rolesEmpty: 'No roles are configured.',
      help: 'Use team_roles in a chat to see roles, team_spawn for fire-and-forget delegation, team_run for automatic fallback, and team_commands/team_command to run configured checks. The Commands section also provides configured checks and Make targets. Config changes apply to new teammates.',
      fallbackModel: 'Fallback',
      primaryModel: 'Primary model',
      editModels: 'Edit models',
      save: 'Save',
      cancel: 'Cancel',
      addFallback: 'Add fallback',
      remove: 'Remove',
      moveUp: 'Move up',
      moveDown: 'Move down',
      selectModel: 'Select a model…',
      selectModelFirst: 'Choose a model in every row or remove the empty row.',
      modelUnknown: 'not in the current catalog',
      notAllowed: 'Not allowed for subagents',
      modelsSaved: 'Model chain saved.',
      editModelsHint: 'Saving rewrites .dsh/team.yml in canonical form; comments are not preserved. Changing a model clears its reasoning effort.',
      noModelsInCatalog: 'No models are available. Configure providers in Settings → Models.',
      specsTitle: 'Specs',
      specsEmpty: 'No specs found in the configured folders.',
      specsFailed: 'Could not load specs',
      specsRoots: 'Spec folders',
      tasks: 'tasks',
      commandsTitle: 'Commands',
      commandsFile: 'Commands file',
      commandsEmpty: 'No project commands are configured. Create .dsh/team-commands.yml in the project root; Make targets below are detected automatically.',
      commandsConfigInvalid: 'The commands config could not be used.',
      makefileInvalid: 'The Makefile could not be used.',
      makefileMissing: 'No Makefile was found in the project root.',
      commandsLoadFailed: 'Could not load project commands',
      commandsTests: 'Tests',
      commandsChecks: 'Checks',
      commandsInfra: 'Infra',
      run: 'Run',
      stop: 'Stop',
      running: 'Running',
      stopping: 'Stopping…',
      stopNotActive: 'The command was not running when Stop arrived.',
      timeout: 'timeout',
      makeTargets: 'Make targets',
      makeTargetsEmpty: 'No described Make targets were found.',
      makeTargetsTruncated: 'Only the first 200 targets are shown.',
      makeTargetConfirm: 'Run Make target',
      shellUnavailable: 'Shell execution is unavailable in this profile; commands and Make targets cannot be run.',
      commandRunFailed: 'Command request failed',
      exitCode: 'exit code',
      duration: 'duration',
      stdout: 'stdout',
      stderr: 'stderr',
      noOutput: 'No output.',
      outputTruncated: 'Output truncated',
      sandboxDenied: 'The sandbox denied part of the command.',
      sandbox: 'Sandbox',
      sandboxRunnerFailed: 'The sandbox runner failed before the command could run.',
      commandPassed: 'passed',
      commandFailed: 'failed',
      commandTimedOut: 'timed out',
      commandAborted: 'aborted',
      commandStopped: 'stopped',
      pipelineTitle: 'AI Pipeline',
      pipelineSubtitle: 'Specs, tasks, verdicts and gate stages for the selected project.',
      pipelineSearch: 'Search by ticket, spec or title…',
      pipelineShowDone: 'Show completed',
      pipelineEmpty: 'No pipeline tasks matched the filters.',
      pipelineHelp: 'Read-only view of specs, verdicts and gate stages. Run team roles in a chat with team_run.',
      pipelineErrors: 'Warnings',
      pipelineG0: 'G0 · new',
      pipelineG1: 'G1 · spec',
      pipelineG23: 'G2–G3 · work',
      pipelineG4: 'G4 · decision',
      pipelineG5: 'G5 · done',
      pipelineOther: 'Other (— / ?)',
      pipelineResearch: 'research',
      pipelineTicket: 'Ticket',
      pipelineStatus: 'Status',
      pipelineCategory: 'Category',
      pipelineStage: 'Stage',
      pipelineNext: 'Next step',
      pipelineProgress: 'Tasks',
      pipelineReview: 'Review',
      pipelineTest: 'Tests',
      pipelineFiles: 'Files',
      pipelineNoFiles: 'No files',
      pipelineMode: 'Mode',
      pipelineRisk: 'Risk',
      pipelineRound: 'round',
      pipelinePreview: 'File preview',
      pipelineClose: 'Close',
      pipelinePreviewFailed: 'Could not read the file',
      pipelinePreviewTruncated: 'Preview truncated',
      pipelineWarnUnfinished: 'Unfinished tasks in tasks.md',
      pipelineWarnRoundMismatch: 'Review and test rounds differ',
      pipelineWarnMultipleSpecs: 'Multiple specs for this ticket',
      pipelineNextWriteSpec: 'Author writes the spec',
      pipelineNextHumanG1: 'Human reviews the spec (G1)',
      pipelineNextWriteCode: 'Plan approved — implementation can start',
      pipelineNextImplement: 'Implementation',
      pipelineNextFixFeedback: 'Fix review/test feedback',
      pipelineNextFixEnvironment: 'Tests did not start (environment error)',
      pipelineNextHumanPr: 'Review and tests are green — human decision on PR',
      pipelineNextWaitReviewer: 'Waiting for the reviewer',
      pipelineNextWaitTester: 'Waiting for the tester',
      pipelineNextDone: 'Done',
      pipelineNextSuperseded: 'Superseded',
      pipelineNextAbandoned: 'Abandoned',
      pipelineNextUnknownStatus: 'Unknown status',
      pipelineNextTicketCreated: 'Task created — start the author',
      pipelineNextResearchReady: 'Research ready (research.md) — review and start the author',
      pipelineNextNoSpec: 'No spec: notes are in tasks/',
      pipelineNewTask: 'New task',
      pipelineCloseForm: 'Cancel',
      pipelineIntakeTicket: 'Ticket (e.g. FS-1234)',
      pipelineIntakeTitle: 'Title',
      pipelineIntakeMode: 'Mode',
      pipelineIntakeType: 'Task type',
      pipelineIntakeDescription: 'Description',
      pipelineIntakeResearch: 'Deep research first',
      pipelineIntakeReport: 'Report after completion',
      pipelineIntakeAttachments: 'Attachments (max 20 files, 10 MiB each)',
      pipelineIntakeDropHint: 'Drop files here or paste screenshots (Ctrl+V). DOCX/XLSX are stored as files without text extraction.',
      pipelineIntakePiiWarning: 'Mask personal data (PII) and secrets before uploading screenshots or logs.',
      pipelineIntakeSubmit: 'Create task',
      pipelineIntakeSubmitting: 'Creating…',
      pipelineIntakeCreated: 'Task created',
      pipelineIntakeAttachFailed: 'Some attachments failed to upload',
      pipelineRemoveFile: 'Remove file',
      pipelineModeSolo: 'solo (category C)',
      pipelineModeSoloTest: 'solo-test (category B)',
      pipelineModeReview: 'review (category B, risky)',
      pipelineModeFull: 'full (category A, spec + G1)',
      pipelineTypeAuto: 'Auto',
      pipelineTypeBug: 'Bug',
      pipelineTypeFeature: 'Feature',
      pipelineRunResearch: 'Deep research',
      pipelineRunAuthor: 'Start author',
      pipelineRunRole: 'Run role',
      pipelineRoleSelect: 'Role',
      pipelineRunsTitle: 'Pipeline runs',
      pipelineRunsActive: 'Active',
      pipelineRunsRecent: 'Recent',
      pipelineRunsEmpty: 'No runs in this session yet.',
      pipelineRunsStop: 'Stop',
      pipelineRunsStopping: 'Stopping…',
      pipelineAgentsUnavailable: 'Agent service is unavailable in this DSH profile; running roles from the UI is disabled.',
      pipelineRunStarted: 'Run started',
      pipelineRunFailed: 'Could not start run',
    }
    const uk = {
      panel: 'Команда',
      title: 'Ролі команди',
      subtitle: 'Ролі, ланцюжки моделей, спеки й команди для вибраного проєкту.',
      workspace: 'Workspace',
      configFile: 'Файл конфігурації',
      refresh: 'Оновити',
      loading: 'Завантаження…',
      noWorkspaces: 'Ще немає workspace. Відкрийте проєкт і оновіть цю сторінку.',
      missingConfig: 'У цьому проєкті немає .dsh/team.yml.',
      missingHint: 'Створіть .dsh/team.yml у корені проєкту, щоб визначити ролі. Ця сторінка лише читає файл; редагуйте його в редакторі.',
      invalidConfig: 'Конфігурацію команди не вдалося використати.',
      loadFailed: 'Не вдалося завантажити дані команди',
      retry: 'Спробувати ще раз',
      defaultRole: 'Роль за замовчуванням',
      defaultBadge: 'За замовчуванням',
      model: 'Модель',
      inheritModel: 'Модель не вказана (використовується модель субагентів DSH або модель батьківського агента)',
      defaultSubagentModel: 'маршрут субагентів за замовчуванням',
      parentModel: 'Успадковує модель батьківської сесії',
      modelNotAllowed: 'Цей маршрут моделі не дозволений для субагентів. Увімкніть його в Plugins → Subagent → Model selection.',
      modelSelectionOff: 'Вибір моделі для субагентів вимкнено; цей маршрут працює, лише якщо збігається з моделлю батьківської сесії.',
      promptMissing: 'Файл промпту недоступний',
      selectionSettingsError: 'Не вдалося прочитати налаштування вибору моделі',
      prompt: 'Файл промпту',
      rolesEmpty: 'Ролі не налаштовані.',
      help: 'Використовуйте team_roles у чаті, щоб побачити ролі, team_spawn для швидкого делегування, team_run для автоматичного fallback і team_commands/team_command для запуску налаштованих перевірок. Секція Команди також показує налаштовані перевірки й цілі Make. Зміни конфігурації діють для нових помічників.',
      fallbackModel: 'Резервна',
      primaryModel: 'Основна модель',
      editModels: 'Редагувати моделі',
      save: 'Зберегти',
      cancel: 'Скасувати',
      addFallback: 'Додати резервну модель',
      remove: 'Видалити',
      moveUp: 'Вгору',
      moveDown: 'Вниз',
      selectModel: 'Виберіть модель…',
      selectModelFirst: 'Виберіть модель у кожному рядку або видаліть порожній рядок.',
      modelUnknown: 'немає в поточному каталозі',
      notAllowed: 'Не дозволено для субагентів',
      modelsSaved: 'Ланцюжок моделей збережено.',
      editModelsHint: 'Збереження переписує .dsh/team.yml у канонічному вигляді; коментарі не зберігаються. Зміна моделі очищає її reasoning effort.',
      noModelsInCatalog: 'Моделей немає. Налаштуйте провайдерів у Settings → Models.',
      specsTitle: 'Спеки',
      specsEmpty: 'У налаштованих папках спек не знайдено.',
      specsFailed: 'Не вдалося завантажити спеки',
      specsRoots: 'Папки спек',
      tasks: 'задачі',
      commandsTitle: 'Команди',
      commandsFile: 'Файл команд',
      commandsEmpty: 'Команди проєкту не налаштовані. Створіть .dsh/team-commands.yml у корені проєкту; цілі Make нижче визначаються автоматично.',
      commandsConfigInvalid: 'Конфігурацію команд не вдалося використати.',
      makefileInvalid: 'Makefile не вдалося використати.',
      makefileMissing: 'У корені проєкту не знайдено Makefile.',
      commandsLoadFailed: 'Не вдалося завантажити команди проєкту',
      commandsTests: 'Тести',
      commandsChecks: 'Перевірки',
      commandsInfra: 'Інфраструктура',
      run: 'Запустити',
      stop: 'Зупинити',
      running: 'Виконується',
      stopping: 'Зупинка…',
      stopNotActive: 'Команда не виконувалася, коли надійшов запит Stop.',
      timeout: 'таймаут',
      makeTargets: 'Цілі Makefile',
      makeTargetsEmpty: 'Описані цілі Makefile не знайдено.',
      makeTargetsTruncated: 'Показано лише перші 200 цілей.',
      makeTargetConfirm: 'Запустити ціль Makefile',
      shellUnavailable: 'Виконання shell недоступне в цьому профілі; команди й цілі Makefile запустити не можна.',
      commandRunFailed: 'Не вдалося запустити команду',
      exitCode: 'код виходу',
      duration: 'тривалість',
      stdout: 'stdout',
      stderr: 'stderr',
      noOutput: 'Вивід відсутній.',
      outputTruncated: 'Вивід обрізано',
      sandboxDenied: 'Sandbox заборонив частину команди.',
      sandbox: 'Sandbox',
      sandboxRunnerFailed: 'Sandbox-виконавець не зміг запустити команду.',
      commandPassed: 'успішно',
      commandFailed: 'помилка',
      commandTimedOut: 'таймаут',
      commandAborted: 'скасовано',
      commandStopped: 'зупинено',
      pipelineTitle: 'AI Pipeline',
      pipelineSubtitle: 'Спеки, задачі, вердикти й етапи гейтів для вибраного проєкту.',
      pipelineSearch: 'Пошук за тікетом, спекою або назвою…',
      pipelineShowDone: 'Показати завершені',
      pipelineEmpty: 'Немає задач, що відповідають фільтрам.',
      pipelineHelp: 'Лише перегляд спек, вердиктів і етапів. Запускайте ролі в чаті через team_run.',
      pipelineErrors: 'Попередження',
      pipelineG0: 'G0 · нова',
      pipelineG1: 'G1 · спека',
      pipelineG23: 'G2–G3 · робота',
      pipelineG4: 'G4 · рішення',
      pipelineG5: 'G5 · готово',
      pipelineOther: 'Інші (— / ?)',
      pipelineResearch: 'дослідження',
      pipelineTicket: 'Тікет',
      pipelineStatus: 'Статус',
      pipelineCategory: 'Категорія',
      pipelineStage: 'Етап',
      pipelineNext: 'Наступний крок',
      pipelineProgress: 'Задачі',
      pipelineReview: 'Рев’ю',
      pipelineTest: 'Тести',
      pipelineFiles: 'Файли',
      pipelineNoFiles: 'Файлів немає',
      pipelineMode: 'Режим',
      pipelineRisk: 'Ризик',
      pipelineRound: 'раунд',
      pipelinePreview: 'Перегляд файлу',
      pipelineClose: 'Закрити',
      pipelinePreviewFailed: 'Не вдалося прочитати файл',
      pipelinePreviewTruncated: 'Перегляд обрізано',
      pipelineWarnUnfinished: 'Незакритих задач у tasks.md',
      pipelineWarnRoundMismatch: 'Різні раунди рев’ю і тестів',
      pipelineWarnMultipleSpecs: 'Кілька спек для цього тікета',
      pipelineNextWriteSpec: 'Автор пише спеку',
      pipelineNextHumanG1: 'Людина перевіряє спеку (гейт G1)',
      pipelineNextWriteCode: 'План затверджено — можна писати код',
      pipelineNextImplement: 'Реалізація',
      pipelineNextFixFeedback: 'Виправити зауваження рев’ю/тестів',
      pipelineNextFixEnvironment: 'Тести не запустились (помилка оточення)',
      pipelineNextHumanPr: 'Рев’ю і тести зелені — рішення людини щодо PR',
      pipelineNextWaitReviewer: 'Чекає рев’юера',
      pipelineNextWaitTester: 'Чекає тестера',
      pipelineNextDone: 'Готово',
      pipelineNextSuperseded: 'Замінено іншою спекою',
      pipelineNextAbandoned: 'Скасовано',
      pipelineNextUnknownStatus: 'Невідомий статус',
      pipelineNextTicketCreated: 'Задача створена — запустіть автора',
      pipelineNextResearchReady: 'Дослідження готове (research.md) — ознайомтесь і запустіть автора',
      pipelineNextNoSpec: 'Задача без спеки: нотатки в tasks/',
      pipelineNewTask: 'Нова задача',
      pipelineCloseForm: 'Скасувати',
      pipelineIntakeTicket: 'Тікет (напр. FS-1234)',
      pipelineIntakeTitle: 'Назва',
      pipelineIntakeMode: 'Режим',
      pipelineIntakeType: 'Тип задачі',
      pipelineIntakeDescription: 'Опис',
      pipelineIntakeResearch: 'Глибоке дослідження першим етапом',
      pipelineIntakeReport: 'Звіт після завершення',
      pipelineIntakeAttachments: 'Вкладення (до 20 файлів, до 10 МіБ кожен)',
      pipelineIntakeDropHint: 'Перетягніть файли сюди або вставте скріншоти (Ctrl+V). DOCX/XLSX зберігаються без автовитягу тексту.',
      pipelineIntakePiiWarning: 'Замаскуйте персональні дані (ПДн) і секрети перед завантаженням скріншотів або логів.',
      pipelineIntakeSubmit: 'Створити задачу',
      pipelineIntakeSubmitting: 'Створення…',
      pipelineIntakeCreated: 'Задачу створено',
      pipelineIntakeAttachFailed: 'Частину вкладень не вдалося завантажити',
      pipelineRemoveFile: 'Прибрати файл',
      pipelineModeSolo: 'solo (категорія C)',
      pipelineModeSoloTest: 'solo-test (категорія B)',
      pipelineModeReview: 'review (категорія B, ризикова)',
      pipelineModeFull: 'full (категорія A, спека + G1)',
      pipelineTypeAuto: 'Авто',
      pipelineTypeBug: 'Баг',
      pipelineTypeFeature: 'Фіча',
      pipelineRunResearch: 'Глибоке дослідження',
      pipelineRunAuthor: 'Запустити автора',
      pipelineRunRole: 'Запустити роль',
      pipelineRoleSelect: 'Роль',
      pipelineRunsTitle: 'Запуски Pipeline',
      pipelineRunsActive: 'Активні',
      pipelineRunsRecent: 'Останні',
      pipelineRunsEmpty: 'У цій сесії запусків ще не було.',
      pipelineRunsStop: 'Зупинити',
      pipelineRunsStopping: 'Зупинка…',
      pipelineAgentsUnavailable: 'Сервіс агентів недоступний у цьому профілі DSH; запуск ролей із UI вимкнено.',
      pipelineRunStarted: 'Запуск стартував',
      pipelineRunFailed: 'Не вдалося запустити роль',
    }
    const ru = {
      panel: 'Команда',
      title: 'Роли команды',
      subtitle: 'Роли, цепочки моделей, спецификации и команды выбранного проекта.',
      workspace: 'Рабочая область',
      configFile: 'Файл конфигурации',
      refresh: 'Обновить',
      loading: 'Загрузка…',
      noWorkspaces: 'Рабочих областей пока нет. Откройте проект и обновите страницу.',
      missingConfig: 'В этом проекте нет .dsh/team.yml.',
      missingHint: 'Создайте .dsh/team.yml в корне проекта, чтобы задать роли. Эта страница только читает файл; редактируйте его в редакторе.',
      invalidConfig: 'Не удалось использовать конфигурацию команды.',
      loadFailed: 'Не удалось загрузить данные команды',
      retry: 'Повторить',
      defaultRole: 'Роль по умолчанию',
      defaultBadge: 'По умолчанию',
      model: 'Модель',
      inheritModel: 'Модель не указана (используется модель субагентов DSH или модель родительского агента)',
      defaultSubagentModel: 'маршрут субагентов по умолчанию',
      parentModel: 'Наследует модель родительской сессии',
      modelNotAllowed: 'Этот маршрут модели не разрешён для субагентов. Включите его в Plugins → Subagent → Model selection.',
      modelSelectionOff: 'Выбор модели для субагентов отключён; этот маршрут работает, только если совпадает с моделью родительской сессии.',
      promptMissing: 'Файл промпта недоступен',
      selectionSettingsError: 'Не удалось прочитать настройки выбора модели',
      prompt: 'Файл промпта',
      rolesEmpty: 'Роли не настроены.',
      help: 'Используйте team_roles в чате, чтобы увидеть роли, team_spawn для быстрого делегирования, team_run для автоматического fallback и team_commands/team_command для запуска настроенных проверок. Раздел Команды также показывает настроенные проверки и цели Make. Изменения конфигурации действуют для новых помощников.',
      fallbackModel: 'Резервная',
      primaryModel: 'Основная модель',
      editModels: 'Редактировать модели',
      save: 'Сохранить',
      cancel: 'Отмена',
      addFallback: 'Добавить резервную модель',
      remove: 'Удалить',
      moveUp: 'Вверх',
      moveDown: 'Вниз',
      selectModel: 'Выберите модель…',
      selectModelFirst: 'Выберите модель в каждой строке или удалите пустую строку.',
      modelUnknown: 'нет в текущем каталоге',
      notAllowed: 'Не разрешено для субагентов',
      modelsSaved: 'Цепочка моделей сохранена.',
      editModelsHint: 'Сохранение переписывает .dsh/team.yml в каноническом виде; комментарии не сохраняются. Смена модели очищает её reasoning effort.',
      noModelsInCatalog: 'Моделей нет. Настройте провайдеров в Settings → Models.',
      specsTitle: 'Спецификации',
      specsEmpty: 'В настроенных папках спецификаций не найдено.',
      specsFailed: 'Не удалось загрузить спецификации',
      specsRoots: 'Папки спецификаций',
      tasks: 'задачи',
      commandsTitle: 'Команды',
      commandsFile: 'Файл команд',
      commandsEmpty: 'Команды проекта не настроены. Создайте .dsh/team-commands.yml в корне проекта; цели Make ниже определяются автоматически.',
      commandsConfigInvalid: 'Конфигурацию команд не удалось использовать.',
      makefileInvalid: 'Makefile не удалось использовать.',
      makefileMissing: 'В корне проекта не найден Makefile.',
      commandsLoadFailed: 'Не удалось загрузить команды проекта',
      commandsTests: 'Тесты',
      commandsChecks: 'Проверки',
      commandsInfra: 'Инфраструктура',
      run: 'Запустить',
      stop: 'Остановить',
      running: 'Выполняется',
      stopping: 'Остановка…',
      stopNotActive: 'Команда не выполнялась к моменту запроса Stop.',
      timeout: 'таймаут',
      makeTargets: 'Цели Makefile',
      makeTargetsEmpty: 'Описанные цели Makefile не найдены.',
      makeTargetsTruncated: 'Показаны только первые 200 целей.',
      makeTargetConfirm: 'Запустить цель Makefile',
      shellUnavailable: 'Выполнение shell недоступно в этом профиле; команды и цели Makefile запустить нельзя.',
      commandRunFailed: 'Не удалось запустить команду',
      exitCode: 'код выхода',
      duration: 'длительность',
      stdout: 'stdout',
      stderr: 'stderr',
      noOutput: 'Вывод отсутствует.',
      outputTruncated: 'Вывод обрезан',
      sandboxDenied: 'Sandbox запретил часть команды.',
      sandbox: 'Sandbox',
      sandboxRunnerFailed: 'Исполнитель sandbox не смог запустить команду.',
      commandPassed: 'успешно',
      commandFailed: 'ошибка',
      commandTimedOut: 'таймаут',
      commandAborted: 'отменено',
      commandStopped: 'остановлено',
      pipelineTitle: 'AI Pipeline',
      pipelineSubtitle: 'Спецификации, задачи, вердикты и этапы гейтов выбранного проекта.',
      pipelineSearch: 'Поиск по тикету, спецификации или названию…',
      pipelineShowDone: 'Показать завершённые',
      pipelineEmpty: 'Нет задач, подходящих под фильтры.',
      pipelineHelp: 'Только просмотр спецификаций, вердиктов и этапов. Запускайте роли в чате через team_run.',
      pipelineErrors: 'Предупреждения',
      pipelineG0: 'G0 · новая',
      pipelineG1: 'G1 · спека',
      pipelineG23: 'G2–G3 · работа',
      pipelineG4: 'G4 · решение',
      pipelineG5: 'G5 · готово',
      pipelineOther: 'Прочие (— / ?)',
      pipelineResearch: 'исследование',
      pipelineTicket: 'Тикет',
      pipelineStatus: 'Статус',
      pipelineCategory: 'Категория',
      pipelineStage: 'Этап',
      pipelineNext: 'Следующий шаг',
      pipelineProgress: 'Задачи',
      pipelineReview: 'Ревью',
      pipelineTest: 'Тесты',
      pipelineFiles: 'Файлы',
      pipelineNoFiles: 'Файлов нет',
      pipelineMode: 'Режим',
      pipelineRisk: 'Риск',
      pipelineRound: 'раунд',
      pipelinePreview: 'Просмотр файла',
      pipelineClose: 'Закрыть',
      pipelinePreviewFailed: 'Не удалось прочитать файл',
      pipelinePreviewTruncated: 'Просмотр обрезан',
      pipelineWarnUnfinished: 'Незакрытых задач в tasks.md',
      pipelineWarnRoundMismatch: 'Разные раунды ревью и тестов',
      pipelineWarnMultipleSpecs: 'Несколько спек для этого тикета',
      pipelineNextWriteSpec: 'Автор пишет спеку',
      pipelineNextHumanG1: 'Человек проверяет спеку (гейт G1)',
      pipelineNextWriteCode: 'План утверждён — можно писать код',
      pipelineNextImplement: 'Реализация',
      pipelineNextFixFeedback: 'Исправить замечания ревью/тестов',
      pipelineNextFixEnvironment: 'Тесты не запустились (ошибка окружения)',
      pipelineNextHumanPr: 'Ревью и тесты зелёные — решение человека по PR',
      pipelineNextWaitReviewer: 'Ждёт ревьюера',
      pipelineNextWaitTester: 'Ждёт тестера',
      pipelineNextDone: 'Готово',
      pipelineNextSuperseded: 'Заменено другой спекой',
      pipelineNextAbandoned: 'Отменено',
      pipelineNextUnknownStatus: 'Неизвестный статус',
      pipelineNextTicketCreated: 'Задача создана — запустите автора',
      pipelineNextResearchReady: 'Исследование готово (research.md) — изучите и запустите автора',
      pipelineNextNoSpec: 'Задача без спеки: заметки в tasks/',
      pipelineNewTask: 'Новая задача',
      pipelineCloseForm: 'Отмена',
      pipelineIntakeTicket: 'Тикет (напр. FS-1234)',
      pipelineIntakeTitle: 'Название',
      pipelineIntakeMode: 'Режим',
      pipelineIntakeType: 'Тип задачи',
      pipelineIntakeDescription: 'Описание',
      pipelineIntakeResearch: 'Глубокое исследование первым этапом',
      pipelineIntakeReport: 'Отчёт после завершения',
      pipelineIntakeAttachments: 'Вложения (до 20 файлов, до 10 МиБ каждый)',
      pipelineIntakeDropHint: 'Перетащите файлы сюда или вставьте скриншоты (Ctrl+V). DOCX/XLSX сохраняются без извлечения текста.',
      pipelineIntakePiiWarning: 'Замаскируйте персональные данные (ПДн) и секреты перед загрузкой скриншотов или логов.',
      pipelineIntakeSubmit: 'Создать задачу',
      pipelineIntakeSubmitting: 'Создание…',
      pipelineIntakeCreated: 'Задача создана',
      pipelineIntakeAttachFailed: 'Часть вложений не удалось загрузить',
      pipelineRemoveFile: 'Убрать файл',
      pipelineModeSolo: 'solo (категория C)',
      pipelineModeSoloTest: 'solo-test (категория B)',
      pipelineModeReview: 'review (категория B, рискованная)',
      pipelineModeFull: 'full (категория A, спека + G1)',
      pipelineTypeAuto: 'Авто',
      pipelineTypeBug: 'Баг',
      pipelineTypeFeature: 'Фича',
      pipelineRunResearch: 'Глубокое исследование',
      pipelineRunAuthor: 'Запустить автора',
      pipelineRunRole: 'Запустить роль',
      pipelineRoleSelect: 'Роль',
      pipelineRunsTitle: 'Запуски Pipeline',
      pipelineRunsActive: 'Активные',
      pipelineRunsRecent: 'Последние',
      pipelineRunsEmpty: 'В этой сессии запусков ещё не было.',
      pipelineRunsStop: 'Остановить',
      pipelineRunsStopping: 'Остановка…',
      pipelineAgentsUnavailable: 'Сервис агентов недоступен в этом профиле DSH; запуск ролей из UI выключен.',
      pipelineRunStarted: 'Запуск стартовал',
      pipelineRunFailed: 'Не удалось запустить роль',
    }
    const zh = {
      panel: '团队',
      title: '团队角色',
      subtitle: '所选项目中的角色、模型链、规格和命令。',
      workspace: '工作区',
      configFile: '配置文件',
      refresh: '刷新',
      loading: '加载中…',
      noWorkspaces: '还没有工作区。请打开一个项目工作区，然后刷新此页。',
      missingConfig: '此项目中没有 .dsh/team.yml。',
      missingHint: '在项目根目录创建 .dsh/team.yml 来定义角色。此页为只读；请在编辑器中修改该文件。',
      invalidConfig: '无法使用该团队配置。',
      loadFailed: '无法加载团队数据',
      retry: '重试',
      defaultRole: '默认角色',
      defaultBadge: '默认',
      model: '模型',
      inheritModel: '未配置模型（使用 DSH 子代理默认模型，或继承父代理模型）',
      defaultSubagentModel: '默认子代理路由',
      parentModel: '继承父会话的模型',
      modelNotAllowed: '此模型路由不允许用于子代理。请在 Plugins → Subagent → Model selection 中启用。',
      modelSelectionOff: '子代理模型选择已禁用；此路由仅在匹配父会话模型时生效。',
      promptMissing: '提示词文件不可用',
      selectionSettingsError: '无法读取模型选择设置',
      prompt: '提示词文件',
      rolesEmpty: '未配置任何角色。',
      help: '在聊天中使用 team_roles 查看角色，使用 team_spawn 进行即时委派，使用 team_run 自动回退，使用 team_commands/team_command 运行已配置的检查。命令部分也显示已配置的检查和 Make 目标。配置更改仅对新的队友生效。',
      fallbackModel: '备用',
      primaryModel: '主模型',
      editModels: '编辑模型',
      save: '保存',
      cancel: '取消',
      addFallback: '添加备用模型',
      remove: '移除',
      moveUp: '上移',
      moveDown: '下移',
      selectModel: '选择模型…',
      selectModelFirst: '请为每一行选择模型，或移除空行。',
      modelUnknown: '不在当前目录中',
      notAllowed: '不允许用于子代理',
      modelsSaved: '模型链已保存。',
      editModelsHint: '保存会以规范格式重写 .dsh/team.yml；不会保留注释。更改模型会清除其 reasoning effort。',
      noModelsInCatalog: '没有可用模型。请在 Settings → Models 中配置提供商。',
      specsTitle: '规格',
      specsEmpty: '在配置的文件夹中未找到规格。',
      specsFailed: '无法加载规格',
      specsRoots: '规格文件夹',
      tasks: '任务',
      commandsTitle: '命令',
      commandsFile: '命令文件',
      commandsEmpty: '尚未配置项目命令。请创建 .dsh/team-commands.yml；下方的 Make 目标会自动发现。',
      commandsConfigInvalid: '无法使用命令配置。',
      makefileInvalid: '无法使用 Makefile。',
      makefileMissing: '项目根目录中未找到 Makefile。',
      commandsLoadFailed: '无法加载项目命令',
      commandsTests: '测试',
      commandsChecks: '检查',
      commandsInfra: '基础设施',
      run: '运行',
      stop: '停止',
      running: '运行中',
      stopping: '正在停止…',
      stopNotActive: '收到停止请求时该命令并未运行。',
      timeout: '超时',
      makeTargets: 'Make 目标',
      makeTargetsEmpty: '未找到带描述的 Make 目标。',
      makeTargetsTruncated: '仅显示前 200 个目标。',
      makeTargetConfirm: '运行 Make 目标',
      shellUnavailable: '此配置中无法执行 shell；不能运行命令和 Make 目标。',
      commandRunFailed: '命令请求失败',
      exitCode: '退出码',
      duration: '耗时',
      stdout: 'stdout',
      stderr: 'stderr',
      noOutput: '没有输出。',
      outputTruncated: '输出已截断',
      sandboxDenied: '沙箱拒绝了命令的部分操作。',
      sandbox: '沙箱',
      sandboxRunnerFailed: '沙箱执行器未能启动命令。',
      commandPassed: '通过',
      commandFailed: '失败',
      commandTimedOut: '超时',
      commandAborted: '已中止',
      commandStopped: '已停止',
      pipelineTitle: 'AI 流水线',
      pipelineSubtitle: '所选项目的规格、任务、评审结论和关卡阶段。',
      pipelineSearch: '按工单、规格或标题搜索…',
      pipelineShowDone: '显示已完成',
      pipelineEmpty: '没有符合筛选条件的流水线任务。',
      pipelineHelp: '只读查看规格、结论和关卡阶段。请在聊天中通过 team_run 运行角色。',
      pipelineErrors: '警告',
      pipelineG0: 'G0 · 新建',
      pipelineG1: 'G1 · 规格',
      pipelineG23: 'G2–G3 · 工作中',
      pipelineG4: 'G4 · 决策',
      pipelineG5: 'G5 · 完成',
      pipelineOther: '其他 (— / ?)',
      pipelineResearch: '调研',
      pipelineTicket: '工单',
      pipelineStatus: '状态',
      pipelineCategory: '类别',
      pipelineStage: '阶段',
      pipelineNext: '下一步',
      pipelineProgress: '任务',
      pipelineReview: '评审',
      pipelineTest: '测试',
      pipelineFiles: '文件',
      pipelineNoFiles: '没有文件',
      pipelineMode: '模式',
      pipelineRisk: '风险',
      pipelineRound: '轮次',
      pipelinePreview: '文件预览',
      pipelineClose: '关闭',
      pipelinePreviewFailed: '无法读取文件',
      pipelinePreviewTruncated: '预览已截断',
      pipelineWarnUnfinished: 'tasks.md 中未完成的任务',
      pipelineWarnRoundMismatch: '评审和测试的轮次不一致',
      pipelineWarnMultipleSpecs: '该工单有多个规格',
      pipelineNextWriteSpec: '作者编写规格',
      pipelineNextHumanG1: '人工评审规格（G1）',
      pipelineNextWriteCode: '计划已批准 — 可以开始实现',
      pipelineNextImplement: '实现',
      pipelineNextFixFeedback: '修复评审/测试反馈',
      pipelineNextFixEnvironment: '测试未启动（环境错误）',
      pipelineNextHumanPr: '评审和测试通过 — 由人决定 PR',
      pipelineNextWaitReviewer: '等待评审',
      pipelineNextWaitTester: '等待测试',
      pipelineNextDone: '完成',
      pipelineNextSuperseded: '已被其他规格替代',
      pipelineNextAbandoned: '已放弃',
      pipelineNextUnknownStatus: '未知状态',
      pipelineNextTicketCreated: '任务已创建 — 启动作者',
      pipelineNextResearchReady: '调研已完成 (research.md) — 查看并启动作者',
      pipelineNextNoSpec: '没有规格：说明在 tasks/ 中',
      pipelineNewTask: '新建任务',
      pipelineCloseForm: '取消',
      pipelineIntakeTicket: '工单 (例如 FS-1234)',
      pipelineIntakeTitle: '标题',
      pipelineIntakeMode: '模式',
      pipelineIntakeType: '任务类型',
      pipelineIntakeDescription: '描述',
      pipelineIntakeResearch: '先执行深度调研',
      pipelineIntakeReport: '完成后生成报告',
      pipelineIntakeAttachments: '附件 (最多 20 个，单个 10 MiB)',
      pipelineIntakeDropHint: '拖放文件到此处或粘贴截图 (Ctrl+V)。DOCX/XLSX 仅作为文件保存，不自动提取文本。',
      pipelineIntakePiiWarning: '上传截图或日志前请先遮盖个人数据 (PII) 与密钥。',
      pipelineIntakeSubmit: '创建任务',
      pipelineIntakeSubmitting: '正在创建…',
      pipelineIntakeCreated: '任务已创建',
      pipelineIntakeAttachFailed: '部分附件上传失败',
      pipelineRemoveFile: '移除文件',
      pipelineModeSolo: 'solo (C 类)',
      pipelineModeSoloTest: 'solo-test (B 类)',
      pipelineModeReview: 'review (B 类，高风险)',
      pipelineModeFull: 'full (A 类，规格 + G1)',
      pipelineTypeAuto: '自动',
      pipelineTypeBug: '缺陷',
      pipelineTypeFeature: '新功能',
      pipelineRunResearch: '深度调研',
      pipelineRunAuthor: '启动作者',
      pipelineRunRole: '运行角色',
      pipelineRoleSelect: '角色',
      pipelineRunsTitle: 'Pipeline 运行',
      pipelineRunsActive: '进行中',
      pipelineRunsRecent: '最近',
      pipelineRunsEmpty: '本次会话尚无运行记录。',
      pipelineRunsStop: '停止',
      pipelineRunsStopping: '正在停止…',
      pipelineAgentsUnavailable: '当前 DSH 配置中 Agent 服务不可用；已禁用界面启动角色。',
      pipelineRunStarted: '运行已启动',
      pipelineRunFailed: '无法启动角色',
    }

    const css = `
      .td-root { height: 100%; overflow: auto; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
      .td-page { max-width: 960px; margin: 0 auto; padding: calc(var(--dsh-frame-top-clearance, 0px) + 24px) clamp(20px, 4vw, 48px) 48px; box-sizing: border-box; }
      .td-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 20px; }
      .td-title { margin: 0; font-size: 20px; line-height: 1.3; font-weight: 500; }
      .td-subtitle { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.5; }
      .td-button { appearance: none; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); padding: 5px 12px; font: inherit; font-size: 13px; line-height: 1.5; cursor: pointer; }
      .td-button:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
      .td-button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
      .td-button:disabled { opacity: 0.55; cursor: default; }
      .td-button-small { padding: 3px 8px; font-size: 12px; }
      .td-toolbar { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; margin-bottom: 16px; }
      .td-select-label { display: flex; flex-direction: column; gap: 4px; min-width: 240px; flex: 1 1 320px; }
      .td-select { height: 32px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); padding: 0 8px; font: inherit; font-size: 13px; }
      .td-select:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
      .td-label { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; }
      .td-card { border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); padding: 16px; }
      .td-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: baseline; margin: 2px 0; font-size: 13px; }
      .td-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; color: var(--dsw-alias-label-secondary); word-break: break-word; }
      .td-warning { color: var(--dsw-alias-state-warn-primary); font-size: 12px; line-height: 1.5; margin-top: 4px; overflow-wrap: anywhere; }
      .td-warning-card { margin-top: 12px; border: 1px solid var(--dsw-alias-state-warn-primary); border-radius: 10px; padding: 12px; color: var(--dsw-alias-state-warn-primary); font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; }
      .td-roles { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr)); gap: 12px; margin: 12px 0 0; padding: 0; list-style: none; }
      .td-role { border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-base); padding: 12px; min-width: 0; }
      .td-role-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
      .td-role-name { margin: 0; font-weight: 600; font-size: 14px; overflow-wrap: anywhere; }
      .td-badge { flex: none; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); padding: 1px 8px; font-size: 11px; line-height: 1.5; }
      .td-description { color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.5; margin-bottom: 8px; overflow-wrap: anywhere; }
      .td-field { display: flex; flex-wrap: wrap; gap: 4px; align-items: baseline; margin-top: 6px; font-size: 13px; line-height: 1.5; }
      .td-role-actions { display: flex; justify-content: flex-end; margin-top: 8px; }
      .td-editor { margin-top: 12px; }
      .td-editor-title { font-size: 13px; font-weight: 600; margin-bottom: 8px; }
      .td-editor-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 8px 0; }
      .td-editor-row-label { min-width: 110px; color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .td-editor-select { flex: 1 1 220px; min-width: 0; }
      .td-editor-row-actions { display: flex; gap: 4px; }
      .td-icon-button { width: 26px; height: 26px; padding: 0; border: 1px solid var(--dsw-alias-border-l1); border-radius: 6px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; cursor: pointer; }
      .td-icon-button:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
      .td-icon-button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
      .td-icon-button:disabled { opacity: 0.45; cursor: default; }
      .td-editor-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
      .td-section-title { margin: 0 0 8px; font-size: 15px; font-weight: 500; }
      .td-specs { margin-top: 24px; }
      .td-spec-list { list-style: none; margin: 8px 0 0; padding: 0; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); overflow: hidden; }
      .td-spec { padding: 10px 12px; border-top: 1px solid var(--dsw-alias-border-l1); }
      .td-spec:first-child { border-top: none; }
      .td-spec-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .td-spec-title { margin: 0; font-size: 13px; font-weight: 600; overflow-wrap: anywhere; }
      .td-spec-meta { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; margin-top: 2px; overflow-wrap: anywhere; }
      .td-warning-list { margin: 6px 0 0; padding-left: 20px; color: var(--dsw-alias-state-warn-primary); font-size: 12px; line-height: 1.5; }
      .td-notice { margin: 8px 0; padding: 8px 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font-size: 12px; }
      .td-editor:focus { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
      .td-commands { margin-top: 24px; }
      .td-command-group { margin-top: 12px; }
      .td-command-group-title { margin: 0 0 6px; font-size: 13px; font-weight: 600; }
      .td-command-list { list-style: none; margin: 0; padding: 0; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); overflow: hidden; }
      .td-command { padding: 10px 12px; border-top: 1px solid var(--dsw-alias-border-l1); }
      .td-command:first-child { border-top: none; }
      .td-command-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
      .td-command-name { font-size: 13px; font-weight: 600; overflow-wrap: anywhere; }
      .td-command-desc { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; margin-top: 2px; overflow-wrap: anywhere; }
      .td-command-line { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 4px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; }
      .td-command-cmd { overflow-wrap: anywhere; }
      .td-command-actions { display: flex; justify-content: flex-end; margin-top: 8px; }
      .td-command-active { margin-top: 10px; }
      .td-progress { height: 6px; margin-top: 6px; border-radius: 999px; overflow: hidden; background: var(--dsw-alias-bg-layer-2); }
      .td-progress > span { display: block; width: 35%; height: 100%; border-radius: 999px; background: var(--dsw-alias-brand-primary); animation: td-indeterminate 1.2s ease-in-out infinite; }
      @keyframes td-indeterminate { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }
      @media (prefers-reduced-motion: reduce) { .td-progress > span { animation: none; width: 100%; opacity: 0.4; } }
      .td-command-result { margin-top: 12px; border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 10px; }
      .td-command-status { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; }
      .td-command-meta { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; margin-top: 2px; overflow-wrap: anywhere; }
      .td-output { margin: 6px 0 0; padding: 8px 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.45; max-height: 260px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; }
      .td-make-details { margin-top: 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); }
      .td-make-details > summary { cursor: pointer; padding: 8px 12px; font-size: 13px; font-weight: 500; }
      .td-make-list { list-style: none; margin: 0; padding: 0; max-height: 320px; overflow: auto; border-top: 1px solid var(--dsw-alias-border-l1); }
      .td-make-item { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; border-top: 1px solid var(--dsw-alias-border-l1); }
      .td-make-item:first-child { border-top: none; }
      .td-make-target { font-size: 12px; overflow-wrap: anywhere; }
      .td-make-desc { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; margin-top: 2px; overflow-wrap: anywhere; }
      .td-make-actions { flex: 0 0 auto; }
      .td-pipeline-summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr)); gap: 8px; margin: 12px 0; }
      .td-stat-card { appearance: none; text-align: left; font: inherit; color: inherit; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); padding: 10px 12px; cursor: pointer; }
      .td-stat-card:hover { background: var(--dsw-alias-bg-layer-2); }
      .td-stat-card:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
      .td-stat-card[aria-pressed="true"] { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-bg-layer-2); }
      .td-stat-label { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.4; }
      .td-stat-value { margin-top: 4px; font-size: 22px; font-weight: 600; line-height: 1.2; }
      .td-pipeline-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 12px; }
      .td-input { flex: 1 1 220px; min-width: 0; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); padding: 6px 8px; font: inherit; font-size: 13px; }
      .td-input:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
      .td-pipeline-check { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary); font-size: 13px; }
      .td-pipeline-list { list-style: none; margin: 12px 0 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
      .td-pipeline-task { border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); padding: 12px; }
      .td-pipeline-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
      .td-pipeline-title { margin: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
      .td-pipeline-subtitle { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; margin-top: 2px; overflow-wrap: anywhere; }
      .td-pipeline-badges { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
      .td-chip { border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; padding: 1px 8px; font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
      .td-chip-success { color: var(--dsw-alias-state-success-primary); border-color: var(--dsw-alias-state-success-primary); }
      .td-chip-warn { color: var(--dsw-alias-state-warn-primary); border-color: var(--dsw-alias-state-warn-primary); }
      .td-chip-error { color: var(--dsw-alias-state-error-primary); border-color: var(--dsw-alias-state-error-primary); }
      .td-chip-neutral { color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-2); }
      .td-pipeline-meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr)); gap: 6px 12px; margin-top: 10px; }
      .td-pipeline-meta-item { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
      .td-pipeline-meta-item strong { color: var(--dsw-alias-label-primary); font-weight: 600; }
      .td-pipeline-warnings { margin: 8px 0 0; padding-left: 18px; color: var(--dsw-alias-state-warn-primary); font-size: 12px; line-height: 1.5; }
      .td-pipeline-files { margin-top: 10px; border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 8px; }
      .td-pipeline-files > summary { cursor: pointer; color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .td-file-list { list-style: none; margin: 6px 0 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
      .td-file-button { border: none; background: transparent; color: var(--dsw-alias-brand-primary); cursor: pointer; font: inherit; font-size: 12px; line-height: 1.5; padding: 0; text-align: left; overflow-wrap: anywhere; }
      .td-file-button:hover { text-decoration: underline; }
      .td-file-button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
      .td-file-directory { color: var(--dsw-alias-label-secondary); font-size: 12px; overflow-wrap: anywhere; }
      .td-preview-card { margin-top: 12px; }
      .td-preview-card:focus { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
      .td-intake-card { margin: 12px 0; }
      .td-intake-card:focus { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
      .td-form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 10px; margin-top: 8px; }
      .td-form-field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
      .td-textarea { width: 100%; box-sizing: border-box; min-height: 92px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); padding: 8px; font: inherit; font-size: 13px; resize: vertical; }
      .td-textarea:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
      .td-form-checks { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 10px; }
      .td-file-drop { margin-top: 10px; border: 1px dashed var(--dsw-alias-border-l1); border-radius: 8px; padding: 10px; background: var(--dsw-alias-bg-base); }
      .td-attach-list { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
      .td-attach-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
      .td-runs-panel { margin: 12px 0; }
      .td-runs-list { list-style: none; margin: 6px 0 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
      .td-run-item { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-base); padding: 8px 10px; font-size: 12px; }
      .td-task-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--dsw-alias-border-l1); }
      .td-preview-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
      .td-preview-title { font-size: 13px; font-weight: 600; overflow-wrap: anywhere; }
      .td-state { color: var(--dsw-alias-label-secondary); font-size: 13px; padding: 24px 0; }
      .td-state-title { font-size: 14px; font-weight: 600; margin-bottom: 6px; }
      .td-hint { color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.5; margin-bottom: 8px; }
      .td-errors { margin: 8px 0 0; padding-left: 20px; color: var(--dsw-alias-state-error-primary); font-size: 13px; line-height: 1.5; white-space: pre-wrap; }
      .td-error-box { border: 1px solid var(--dsw-alias-state-error-primary); border-radius: 10px; padding: 12px; margin-bottom: 16px; color: var(--dsw-alias-state-error-primary); font-size: 13px; line-height: 1.5; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
      .td-help { margin-top: 16px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; }
      @media (max-width: 767px) {
        .td-page { padding-left: 20px; padding-right: 20px; }
      }
    `

    function TeamIcon(props) {
      const size = typeof props.size === 'number' ? props.size : 18
      const gradientId = 'td-icon-' + String(React.useId()).replace(/[^a-zA-Z0-9_-]/g, '')
      const paint = 'url(#' + gradientId + ')'
      return h('svg', {
        width: size, height: size, viewBox: '0 0 36 36', fill: 'none',
        'aria-hidden': true, focusable: false,
      },
      h('defs', null,
        h('linearGradient', { id: gradientId, x1: '10', y1: '8', x2: '26', y2: '28', gradientUnits: 'userSpaceOnUse' },
          h('stop', { stopColor: '#67C7FE' }),
          h('stop', { offset: '1', stopColor: '#3F77D8' })
        )
      ),
      h('path', { d: 'M15.7 12.6 L12.2 22.2', stroke: paint, strokeWidth: 2.2, strokeLinecap: 'round' }),
      h('path', { d: 'M20.3 12.6 L23.8 22.2', stroke: paint, strokeWidth: 2.2, strokeLinecap: 'round' }),
      h('circle', { cx: '18', cy: '10', r: '3.4', fill: paint }),
      h('circle', { cx: '10', cy: '25.5', r: '3', fill: paint, fillOpacity: '0.94' }),
      h('circle', { cx: '26', cy: '25.5', r: '3', fill: paint, fillOpacity: '0.94' }))
    }

    function PipelineIcon(props) {
      const size = typeof props.size === 'number' ? props.size : 18
      const gradientId = 'td-pipeline-icon-' + String(React.useId()).replace(/[^a-zA-Z0-9_-]/g, '')
      const paint = 'url(#' + gradientId + ')'
      return h('svg', {
        width: size, height: size, viewBox: '0 0 36 36', fill: 'none',
        'aria-hidden': true, focusable: false,
      },
      h('defs', null,
        h('linearGradient', { id: gradientId, x1: '8', y1: '7', x2: '28', y2: '29', gradientUnits: 'userSpaceOnUse' },
          h('stop', { stopColor: '#67C7FE' }),
          h('stop', { offset: '1', stopColor: '#3F77D8' })
        )
      ),
      h('path', { d: 'M12 10 H24 M10 13 L9 23 M26 13 L27 23 M12 26 H24', stroke: paint, strokeWidth: 2, strokeLinecap: 'round' }),
      h('circle', { cx: '9', cy: '10', r: '3', fill: paint }),
      h('circle', { cx: '27', cy: '10', r: '3', fill: paint }),
      h('circle', { cx: '9', cy: '26', r: '3', fill: paint }),
      h('circle', { cx: '27', cy: '26', r: '3', fill: paint }))
    }

    const PIPELINE_NEXT_KEYS = {
      'write-spec': 'pipelineNextWriteSpec',
      'human-g1': 'pipelineNextHumanG1',
      'write-code': 'pipelineNextWriteCode',
      implement: 'pipelineNextImplement',
      'fix-feedback': 'pipelineNextFixFeedback',
      'fix-environment': 'pipelineNextFixEnvironment',
      'human-pr': 'pipelineNextHumanPr',
      'wait-reviewer': 'pipelineNextWaitReviewer',
      'wait-tester': 'pipelineNextWaitTester',
      done: 'pipelineNextDone',
      superseded: 'pipelineNextSuperseded',
      abandoned: 'pipelineNextAbandoned',
      'unknown-status': 'pipelineNextUnknownStatus',
      'ticket-created': 'pipelineNextTicketCreated',
      'research-ready': 'pipelineNextResearchReady',
      'no-spec': 'pipelineNextNoSpec',
    }

    function pipelineNextLabel(t, code) {
      const key = PIPELINE_NEXT_KEYS[code]
      return key ? t(key) : String(code)
    }

    function pipelineStageClass(stage) {
      if (stage === 'G4') return 'td-chip-success'
      if (stage === 'G0' || stage === 'G1') return 'td-chip-warn'
      if (stage === '?') return 'td-chip-error'
      return 'td-chip-neutral'
    }

    function pipelineVerdictClass(verdict) {
      if (verdict === 'approve' || verdict === 'pass') return 'td-chip-success'
      if (verdict === 'changes-requested') return 'td-chip-warn'
      if (verdict === 'fail' || verdict === 'env-error') return 'td-chip-error'
      return 'td-chip-neutral'
    }

    function pipelineVerdictText(t, verdict) {
      if (!verdict) return '—'
      return String(verdict.verdict) + ' · ' + t('pipelineRound') + ' ' + verdict.round
    }

    function pipelineWarningText(t, warning) {
      if (warning.code === 'unfinished-tasks') return t('pipelineWarnUnfinished') + ': ' + warning.count
      if (warning.code === 'round-mismatch') {
        return t('pipelineWarnRoundMismatch') + ': ' + warning.reviewRound + '/' + warning.testRound
      }
      if (warning.code === 'multiple-specs') return t('pipelineWarnMultipleSpecs') + ': ' + warning.count
      return String(warning.code)
    }

    function flattenCatalog(catalog) {
      const entries = []
      if (!catalog || !Array.isArray(catalog.providers)) return entries
      for (const provider of catalog.providers) {
        const models = Array.isArray(provider.models) ? provider.models : []
        for (const model of models) {
          entries.push({
            provider: model.provider || provider.id,
            model: model.id,
            name: model.name || model.id,
            allowed: model.allowed,
          })
        }
      }
      return entries
    }

    function RoleCard(props) {
      const role = props.role
      const t = props.t
      const detail = props.detail
      const modelEntries = detail && Array.isArray(detail.models) && detail.models.length > 0
        ? detail.models
        : (Array.isArray(role.models) && role.models.length > 0
          ? role.models.map(function (model) {
            return {
              kind: 'role',
              provider: model.provider,
              model: model.model,
              ...(model.reasoningEffort ? { reasoningEffort: model.reasoningEffort } : {}),
              allowed: null,
            }
          })
          : [{ kind: 'parent' }])
      const promptWarning = detail && detail.promptOk === false
        ? t('promptMissing') + (detail.promptError ? ': ' + detail.promptError : '')
        : ''
      return h('li', { className: 'td-role' },
        h('div', { className: 'td-role-head' },
          h('h2', { className: 'td-role-name' }, role.name),
          props.isDefault ? h('span', { className: 'td-badge' }, t('defaultBadge')) : null
        ),
        role.description ? h('div', { className: 'td-description' }, role.description) : null,
        modelEntries.map(function (entry, index) {
          const label = index === 0 ? t('model') : (t('fallbackModel') + ' ' + index)
          let text
          let warning = ''
          if (entry.kind === 'role') {
            text = entry.provider + '/' + entry.model
              + (entry.reasoningEffort ? ' · ' + entry.reasoningEffort : '')
            if (entry.allowed === false) warning = t('modelNotAllowed')
            else if (entry.allowed === null && !props.selectionError) warning = t('modelSelectionOff')
          } else if (entry.kind === 'default') {
            text = entry.provider + '/' + entry.model + ' (' + t('defaultSubagentModel') + ')'
          } else {
            text = t('parentModel')
          }
          return h('div', { key: 'model-' + index },
            h('div', { className: 'td-field' },
              h('span', { className: 'td-label' }, label + ':'),
              h('span', null, text)
            ),
            warning === '' ? null : h('div', { className: 'td-warning' }, warning)
          )
        }),
        h('div', { className: 'td-field' },
          h('span', { className: 'td-label' }, t('prompt') + ':'),
          h('span', { className: 'td-mono' }, role.prompt)
        ),
        promptWarning === '' ? null : h('div', { className: 'td-warning' }, promptWarning),
        h('div', { className: 'td-role-actions' },
          h('button', {
            type: 'button',
            className: 'td-button td-button-small',
            onClick: props.onEdit,
            disabled: props.saving === true || props.editorOpen === true,
            'aria-label': t('editModels') + ': ' + role.name,
            'aria-expanded': props.isEditing === true,
            'aria-controls': props.isEditing === true ? 'td-model-editor' : undefined,
          }, t('editModels'))
        )
      )
    }

    function ModelEditor(props) {
      const t = props.t
      const catalog = props.catalog
      const groups = catalog && Array.isArray(catalog.providers) ? catalog.providers : []
      const entries = flattenCatalog(catalog)
      const rows = Array.isArray(props.rows) ? props.rows : []
      const saving = props.saving === true
      const catalogReady = props.catalogLoading !== true && props.catalogError === ''
      const hasCatalog = entries.length > 0
      const selectionError = catalog && catalog.selection && typeof catalog.selection.error === 'string'
        ? catalog.selection.error
        : ''
      return h('div', {
        className: 'td-card td-editor',
        id: 'td-model-editor',
        tabIndex: -1,
        ref: props.containerRef,
        role: 'group',
        'aria-label': t('editModels') + ': ' + props.roleName,
      },
      h('div', { className: 'td-editor-title' }, t('editModels') + ': ' + props.roleName),
      props.catalogLoading ? h('div', { className: 'td-hint', role: 'status' }, t('loading')) : null,
      props.catalogError ? h('div', { className: 'td-warning', role: 'alert' }, t('loadFailed') + ': ' + props.catalogError) : null,
      selectionError !== ''
        ? h('div', { className: 'td-warning', role: 'alert' }, t('selectionSettingsError') + ': ' + selectionError)
        : null,
      catalogReady && !hasCatalog
        ? h('div', { className: 'td-hint' }, t('noModelsInCatalog'))
        : null,
      rows.length === 0 ? h('div', { className: 'td-hint' }, t('inheritModel')) : null,
      rows.map(function (row, index) {
        const hasValue = typeof row.provider === 'string' && row.provider !== ''
          && typeof row.model === 'string' && row.model !== ''
        const value = hasValue ? JSON.stringify([row.provider, row.model]) : ''
        const entry = hasValue
          ? entries.find(function (item) { return item.provider === row.provider && item.model === row.model })
          : undefined
        const label = index === 0 ? t('primaryModel') : (t('fallbackModel') + ' ' + index)
        let warning = ''
        if (catalogReady) {
          if (hasValue && entry === undefined) warning = t('modelUnknown')
          else if (entry !== undefined && entry.allowed === false) warning = t('notAllowed')
          else if (entry !== undefined && entry.allowed === null && selectionError === '') warning = t('modelSelectionOff')
        }
        const warningId = 'td-model-warning-' + (row.key || index)
        return h('div', { key: row.key || 'model-row-' + index },
          h('div', { className: 'td-editor-row' },
            h('span', { className: 'td-editor-row-label' }, label),
            h('select', {
              className: 'td-select td-editor-select',
              value: value,
              'aria-label': label + ' ' + props.roleName,
              'aria-describedby': warning === '' ? undefined : warningId,
              disabled: saving,
              onChange: function (event) { props.onChange(index, event.target.value) },
            },
            h('option', { value: '' }, t('selectModel')),
            value !== '' && entry === undefined
              ? h('option', {
                value: value,
              }, row.provider + '/' + row.model + (catalogReady ? ' (' + t('modelUnknown') + ')' : ''))
              : null,
            groups.map(function (provider) {
              const models = Array.isArray(provider.models) ? provider.models : []
              return h('optgroup', {
                key: provider.id,
                label: (provider.name || provider.id) + ' (' + provider.id + ')',
              }, models.map(function (model) {
                const optionValue = JSON.stringify([model.provider || provider.id, model.id])
                return h('option', { key: optionValue, value: optionValue }, model.name || model.id)
              }))
            })),
            h('div', { className: 'td-editor-row-actions' },
              h('button', {
                type: 'button',
                className: 'td-icon-button',
                'aria-label': t('moveUp') + ' ' + label,
                disabled: saving || index === 0,
                onClick: function () { props.onMove(index, -1) },
              }, '↑'),
              h('button', {
                type: 'button',
                className: 'td-icon-button',
                'aria-label': t('moveDown') + ' ' + label,
                disabled: saving || index === rows.length - 1,
                onClick: function () { props.onMove(index, 1) },
              }, '↓'),
              h('button', {
                type: 'button',
                className: 'td-icon-button',
                'aria-label': t('remove') + ' ' + label,
                disabled: saving,
                onClick: function () { props.onRemove(index) },
              }, '×')
            )
          ),
          warning === '' ? null : h('div', { id: warningId, className: 'td-warning' }, warning)
        )
      }),
      h('div', { className: 'td-hint', style: { marginTop: '8px' } }, t('editModelsHint')),
      h('div', { className: 'td-editor-actions' },
        h('button', {
          type: 'button',
          className: 'td-button td-button-small',
          onClick: props.onAdd,
          disabled: saving || !hasCatalog,
        }, t('addFallback')),
        h('button', {
          type: 'button',
          className: 'td-button td-button-small',
          onClick: props.onSave,
          disabled: saving,
        }, t('save')),
        h('button', {
          type: 'button',
          className: 'td-button td-button-small',
          onClick: props.onCancel,
          disabled: saving,
        }, t('cancel'))
      ),
      props.error ? h('div', { className: 'td-errors', role: 'alert' }, props.error) : null
      )
    }

    function TeamPage(props) {
      const t = typeof props.t === 'function' ? props.t : function (key) { return en[key] || key }
      const [workspaces, setWorkspaces] = React.useState(null)
      const workspacesRef = React.useRef(workspaces)
      workspacesRef.current = workspaces
      const [workspaceId, setWorkspaceId] = React.useState(function () {
        try {
          return window.localStorage.getItem('dsh.team.workspaceId') || ''
        } catch (storageError) {
          return ''
        }
      })
      const [team, setTeam] = React.useState(null)
      const [workspacesLoading, setWorkspacesLoading] = React.useState(true)
      const [teamLoading, setTeamLoading] = React.useState(false)
      const [workspacesError, setWorkspacesError] = React.useState('')
      const [teamError, setTeamError] = React.useState('')
      const [modelCatalog, setModelCatalog] = React.useState(null)
      const [modelCatalogLoading, setModelCatalogLoading] = React.useState(true)
      const [modelCatalogError, setModelCatalogError] = React.useState('')
      const [editingRole, setEditingRole] = React.useState(null)
      const [draftModels, setDraftModels] = React.useState([])
      const [saving, setSaving] = React.useState(false)
      const [saveError, setSaveError] = React.useState('')
      const [specs, setSpecs] = React.useState(null)
      const [specsLoading, setSpecsLoading] = React.useState(false)
      const [specsError, setSpecsError] = React.useState('')
      const [editorNotice, setEditorNotice] = React.useState('')
      const [commandsData, setCommandsData] = React.useState(null)
      const [commandsLoading, setCommandsLoading] = React.useState(false)
      const [commandsError, setCommandsError] = React.useState('')
      const [commandRunning, setCommandRunning] = React.useState(null)
      const [commandResult, setCommandResult] = React.useState(null)
      const [commandError, setCommandError] = React.useState('')
      const [commandStopping, setCommandStopping] = React.useState(false)
      const [commandsReload, setCommandsReload] = React.useState(0)
      const [reload, setReload] = React.useState(0)
      const editorRef = React.useRef(null)
      const editTriggerRef = React.useRef(null)
      const draftRowCounter = React.useRef(0)
      const workspaceIdRef = React.useRef(workspaceId)
      workspaceIdRef.current = workspaceId
      const commandsActive = commandRunning !== null
        || (commandsData !== null && commandsData.active !== null && commandsData.active !== undefined)
      const busy = workspacesLoading || teamLoading || saving
      const hasWorkspaces = Array.isArray(workspaces) && workspaces.length > 0

      React.useEffect(function () {
        try {
          if (workspaceId === '') window.localStorage.removeItem('dsh.team.workspaceId')
          else window.localStorage.setItem('dsh.team.workspaceId', workspaceId)
        } catch (storageError) {
          // The selection still works for this mount when storage is unavailable.
        }
      }, [workspaceId])

      React.useEffect(function () {
        setEditingRole(null)
        setDraftModels([])
        setSaveError('')
        setEditorNotice('')
        setCommandsData(null)
        setCommandsError('')
        setCommandResult(null)
        setCommandError('')
        setCommandRunning(null)
        setCommandStopping(false)
        setCommandsReload(0)
      }, [workspaceId])

      React.useEffect(function () {
        if (editingRole === null || editorRef.current === null) return
        const node = editorRef.current
        if (typeof node.focus === 'function') node.focus()
        if (typeof node.scrollIntoView === 'function') node.scrollIntoView({ block: 'nearest' })
      }, [editingRole])

      React.useEffect(function () {
        let cancelled = false
        setWorkspacesLoading(true)
        setWorkspacesError('')
        fetch('/dsh-team-dashboard/workspaces', { credentials: 'same-origin' })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function (body) {
            if (cancelled) return
            const list = Array.isArray(body.workspaces) ? body.workspaces : []
            setWorkspaces(list)
            setWorkspaceId(function (previous) {
              return previous !== '' && list.some(function (item) { return item.id === previous })
                ? previous
                : (list.length > 0 ? list[0].id : '')
            })
          })
          .catch(function (loadError) {
            if (cancelled) return
            setWorkspaces(function (previous) { return previous === null ? [] : previous })
            setWorkspacesError(loadError && loadError.message ? loadError.message : String(loadError))
          })
          .finally(function () { if (!cancelled) setWorkspacesLoading(false) })
        return function () { cancelled = true }
      }, [reload])

      React.useEffect(function () {
        if (workspaceId === '' || !hasWorkspaces) {
          setTeam(null)
          setTeamError('')
          setTeamLoading(false)
          return undefined
        }
        let cancelled = false
        setTeam(null)
        setTeamError('')
        setTeamLoading(true)
        fetch('/dsh-team-dashboard/team?workspaceId=' + encodeURIComponent(workspaceId), { credentials: 'same-origin' })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function (body) { if (!cancelled) setTeam(body) })
          .catch(function (loadError) {
            if (cancelled) return
            setTeamError(loadError && loadError.message ? loadError.message : String(loadError))
          })
          .finally(function () { if (!cancelled) setTeamLoading(false) })
        return function () { cancelled = true }
      }, [workspaceId, reload, hasWorkspaces])

      React.useEffect(function () {
        let cancelled = false
        setModelCatalogLoading(true)
        setModelCatalogError('')
        fetch('/dsh-team-dashboard/models', { credentials: 'same-origin' })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function (body) { if (!cancelled) setModelCatalog(body) })
          .catch(function (loadError) {
            if (cancelled) return
            setModelCatalog(null)
            setModelCatalogError(loadError && loadError.message ? loadError.message : String(loadError))
          })
          .finally(function () { if (!cancelled) setModelCatalogLoading(false) })
        return function () { cancelled = true }
      }, [reload])

      React.useEffect(function () {
        if (workspaceId === '' || !hasWorkspaces || team === null || team.state !== 'ok') {
          setSpecs(null)
          setSpecsError('')
          setSpecsLoading(false)
          return undefined
        }
        let cancelled = false
        setSpecsLoading(true)
        setSpecsError('')
        fetch('/dsh-team-dashboard/specs?workspaceId=' + encodeURIComponent(workspaceId), { credentials: 'same-origin' })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function (body) { if (!cancelled) setSpecs(body) })
          .catch(function (loadError) {
            if (cancelled) return
            setSpecs(null)
            setSpecsError(loadError && loadError.message ? loadError.message : String(loadError))
          })
          .finally(function () { if (!cancelled) setSpecsLoading(false) })
        return function () { cancelled = true }
      }, [workspaceId, hasWorkspaces, team, reload])

      React.useEffect(function () {
        if (workspaceId === '' || !hasWorkspaces) {
          setCommandsData(null)
          setCommandsError('')
          setCommandsLoading(false)
          return undefined
        }
        let cancelled = false
        setCommandsLoading(true)
        setCommandsError('')
        fetch('/dsh-team-dashboard/commands?workspaceId=' + encodeURIComponent(workspaceId), { credentials: 'same-origin' })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function (body) { if (!cancelled) setCommandsData(body) })
          .catch(function (loadError) {
            if (cancelled) return
            setCommandsData(null)
            setCommandsError(loadError && loadError.message ? loadError.message : String(loadError))
          })
          .finally(function () { if (!cancelled) setCommandsLoading(false) })
        return function () { cancelled = true }
      }, [workspaceId, hasWorkspaces, reload, commandsReload])

      React.useEffect(function () {
        if (workspaceId === '' || !hasWorkspaces) return undefined
        const onFocus = function () {
          if (workspaceIdRef.current === workspaceId) {
            setCommandsReload(function (value) { return value + 1 })
          }
        }
        const onVisibility = function () {
          if (document.visibilityState === 'visible') onFocus()
        }
        window.addEventListener('focus', onFocus)
        document.addEventListener('visibilitychange', onVisibility)
        return function () {
          window.removeEventListener('focus', onFocus)
          document.removeEventListener('visibilitychange', onVisibility)
        }
      }, [workspaceId, hasWorkspaces])

      React.useEffect(function () {
        if (workspaceId === '' || !hasWorkspaces || !commandsActive || commandsLoading) return undefined
        const timer = window.setInterval(function () {
          if (workspaceIdRef.current === workspaceId) {
            setCommandsReload(function (value) { return value + 1 })
          }
        }, 2000)
        return function () { window.clearInterval(timer) }
      }, [workspaceId, hasWorkspaces, commandsActive, commandsLoading])

      function refresh() {
        closeEditor(false)
        setEditorNotice('')
        setCommandResult(null)
        setCommandError('')
        setReload(function (value) { return value + 1 })
      }

      function errorBox(message) {
        if (message === '') return null
        return h('div', { className: 'td-error-box' },
          h('span', { role: 'alert' }, t('loadFailed') + ': ' + message),
          h('button', {
            type: 'button',
            className: 'td-button',
            onClick: refresh,
            disabled: busy || editingRole !== null,
          }, t('retry')))
      }
      const errorMessage = [workspacesError, teamError]
        .filter(function (message) { return message !== '' })
        .join(' | ')

      function focusPageTitle() {
        const heading = document.getElementById('td-page-title')
        if (heading && typeof heading.focus === 'function') heading.focus()
      }

      function closeEditor(restoreFocus) {
        setEditingRole(null)
        setDraftModels([])
        setSaveError('')
        if (restoreFocus === true) {
          window.setTimeout(function () {
            const trigger = editTriggerRef.current
            if (trigger && document.contains(trigger)) {
              trigger.focus()
              return
            }
            focusPageTitle()
          }, 0)
        }
      }

      function nextDraftKey() {
        draftRowCounter.current += 1
        return 'row-' + draftRowCounter.current
      }

      function startEdit(role, trigger) {
        if (editingRole !== null) return
        editTriggerRef.current = trigger || null
        setEditorNotice('')
        setDraftModels((role.models || []).map(function (model) {
          return {
            key: nextDraftKey(),
            provider: model.provider,
            model: model.model,
            ...(model.reasoningEffort ? { reasoningEffort: model.reasoningEffort } : {}),
          }
        }))
        setEditingRole(role.name)
        setSaveError('')
      }

      function changeDraftModel(index, value) {
        if (saveError !== '') setSaveError('')
        if (value === '') {
          setDraftModels(function (rows) {
            return rows.map(function (row, rowIndex) {
              return rowIndex === index ? { key: row.key, provider: '', model: '' } : row
            })
          })
          return
        }
        let parsed
        try {
          parsed = JSON.parse(value)
        } catch (parseError) {
          return
        }
        if (!Array.isArray(parsed) || parsed.length !== 2) return
        const provider = String(parsed[0])
        const model = String(parsed[1])
        setDraftModels(function (rows) {
          return rows.map(function (row, rowIndex) {
            if (rowIndex !== index) return row
            if (row.provider === provider && row.model === model) return row
            return { key: row.key, provider: provider, model: model }
          })
        })
      }

      function addDraftModel() {
        if (saveError !== '') setSaveError('')
        const key = nextDraftKey()
        setDraftModels(function (rows) { return rows.concat([{ key: key, provider: '', model: '' }]) })
      }

      function removeDraftModel(index) {
        if (saveError !== '') setSaveError('')
        setDraftModels(function (rows) {
          return rows.filter(function (row, rowIndex) { return rowIndex !== index })
        })
        window.setTimeout(function () {
          if (editorRef.current && typeof editorRef.current.focus === 'function') editorRef.current.focus()
        }, 0)
      }

      function moveDraftModel(index, delta) {
        if (saveError !== '') setSaveError('')
        setDraftModels(function (rows) {
          const target = index + delta
          if (target < 0 || target >= rows.length) return rows
          const next = rows.slice()
          const moved = next[index]
          next[index] = next[target]
          next[target] = moved
          return next
        })
      }

      function saveModels() {
        if (editingRole === null) return
        if (draftModels.some(function (row) {
          return typeof row.provider !== 'string' || row.provider === ''
            || typeof row.model !== 'string' || row.model === ''
        })) {
          setSaveError(t('selectModelFirst'))
          return
        }
        const models = draftModels.map(function (row) {
          return {
            provider: row.provider,
            model: row.model,
            ...(row.reasoningEffort ? { reasoningEffort: row.reasoningEffort } : {}),
          }
        })
        setSaving(true)
        setSaveError('')
        setEditorNotice('')
        fetch('/dsh-team-dashboard/role-models', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ workspaceId: workspaceId, role: editingRole, models: models }),
        })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function () {
            setSaving(false)
            closeEditor(false)
            setEditorNotice(t('modelsSaved'))
            setReload(function (value) { return value + 1 })
            window.setTimeout(focusPageTitle, 0)
          })
          .catch(function (saveFailure) {
            setSaving(false)
            setSaveError(saveFailure && saveFailure.message ? saveFailure.message : String(saveFailure))
          })
      }

      function selectWorkspace(id) {
        setWorkspaceId(id)
        closeEditor(false)
        setEditorNotice('')
      }

      function commandStatusLabel(status) {
        if (status === 'passed') return t('commandPassed')
        if (status === 'failed') return t('commandFailed')
        if (status === 'timed-out') return t('commandTimedOut')
        if (status === 'aborted') return t('commandAborted')
        if (status === 'stopped') return t('commandStopped')
        return String(status)
      }

      function formatDuration(ms) {
        if (typeof ms !== 'number' || !isFinite(ms)) return '—'
        return ms >= 1000 ? (ms / 1000).toFixed(1) + ' s' : ms + ' ms'
      }

      function runCommandRequest(payload, descriptor) {
        if (commandsActive || commandStopping) return
        const runWorkspace = workspaceId
        setCommandRunning(descriptor)
        setCommandResult(null)
        setCommandError('')
        setCommandStopping(false)
        fetch('/dsh-team-dashboard/commands/run', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function (result) {
            if (workspaceIdRef.current !== runWorkspace) return
            setCommandRunning(null)
            setCommandStopping(false)
            setCommandError('')
            setCommandResult(result)
            setCommandsReload(function (value) { return value + 1 })
          })
          .catch(function (failure) {
            if (workspaceIdRef.current !== runWorkspace) return
            setCommandRunning(null)
            setCommandStopping(false)
            setCommandError(failure && failure.message ? failure.message : String(failure))
            setCommandsReload(function (value) { return value + 1 })
          })
      }

      function runConfigured(command) {
        if (commandsActive || commandStopping || commandsLoading || commandsData === null
          || commandsData.shellAvailable === false) return
        runCommandRequest({ workspaceId: workspaceId, id: command.id }, {
          kind: 'command',
          id: command.id,
          label: command.label,
          command: command.command,
          timeoutMs: command.timeoutMs,
        })
      }

      function runMakeTarget(target) {
        if (commandsActive || commandStopping || commandsLoading || commandsData === null
          || commandsData.shellAvailable === false) return
        const proceed = typeof window !== 'undefined' && typeof window.confirm === 'function'
          ? window.confirm(t('makeTargetConfirm') + ' ' + target.target + '?')
          : true
        if (!proceed) return
        runCommandRequest({ workspaceId: workspaceId, target: target.target }, {
          kind: 'make',
          target: target.target,
          label: 'make ' + target.target,
          command: 'make --no-print-directory ' + target.target,
          timeoutMs: 120000,
        })
      }

      function stopCommand() {
        if (!commandsActive || commandStopping) return
        const runWorkspace = workspaceId
        setCommandStopping(true)
        fetch('/dsh-team-dashboard/commands/stop', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ workspaceId: workspaceId }),
        })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function (stopBody) {
            if (workspaceIdRef.current !== runWorkspace) return
            if (stopBody === null || typeof stopBody !== 'object' || stopBody.stopped !== true) {
              setCommandStopping(false)
              setCommandError(t('stopNotActive'))
              return
            }
            setCommandsData(function (previous) {
              if (previous === null || previous.active === null || previous.active === undefined) return previous
              return { ...previous, active: null }
            })
            if (commandRunning === null) {
              setCommandStopping(false)
              window.setTimeout(function () {
                if (workspaceIdRef.current === runWorkspace) {
                  setCommandsReload(function (value) { return value + 1 })
                }
              }, 500)
            }
          })
          .catch(function (failure) {
            if (workspaceIdRef.current !== runWorkspace) return
            setCommandStopping(false)
            setCommandError(failure && failure.message ? failure.message : String(failure))
          })
      }

      function renderCommandResult() {
        if (commandResult === null) return null
        const result = commandResult
        const exit = result.exitCode === null || result.exitCode === undefined ? '—' : result.exitCode
        const output = []
        if (result.stdout && typeof result.stdout.text === 'string' && result.stdout.text !== '') {
          output.push(h('div', { key: 'stdout-label', className: 'td-command-meta' }, t('stdout') + ':'))
          output.push(h('pre', { key: 'stdout-text', className: 'td-output', tabIndex: 0 }, result.stdout.text))
          if (result.stdout.truncated) {
            output.push(h('div', { key: 'stdout-truncated', className: 'td-warning' },
              t('outputTruncated') + (result.stdout.spillPath ? ': ' + result.stdout.spillPath : '')))
          }
        }
        if (result.stderr && typeof result.stderr.text === 'string' && result.stderr.text !== '') {
          output.push(h('div', { key: 'stderr-label', className: 'td-command-meta' }, t('stderr') + ':'))
          output.push(h('pre', { key: 'stderr-text', className: 'td-output', tabIndex: 0 }, result.stderr.text))
          if (result.stderr.truncated) {
            output.push(h('div', { key: 'stderr-truncated', className: 'td-warning' },
              t('outputTruncated') + (result.stderr.spillPath ? ': ' + result.stderr.spillPath : '')))
          }
        }
        return h('div', { className: 'td-command-result' },
          h('div', { className: 'td-command-status', role: 'status', 'aria-live': 'polite' },
            h('span', null, result.label || result.command),
            h('span', { className: 'td-badge' }, commandStatusLabel(result.status))
          ),
          h('div', { className: 'td-command-meta td-mono' }, result.command),
          h('div', { className: 'td-command-meta' },
            t('exitCode') + ': ' + exit + ' · ' + t('duration') + ': ' + formatDuration(result.durationMs)
            + ' · ' + t('timeout') + ': ' + result.timeoutMs + ' ms'),
          result.sandbox !== null && result.sandbox !== undefined
            ? h('div', { className: 'td-command-meta' },
              t('sandbox') + ': ' + (result.sandbox.mode || 'unknown')
              + (result.sandbox.enforcement ? ' (' + result.sandbox.enforcement + ')' : ''))
            : null,
          result.sandbox !== null && result.sandbox !== undefined && result.sandbox.denied === true
            ? h('div', { className: 'td-warning' }, t('sandboxDenied'))
            : null,
          result.sandbox !== null && result.sandbox !== undefined && result.sandbox.runnerFailed === true
            ? h('div', { className: 'td-warning' }, t('sandboxRunnerFailed'))
            : null,
          output.length === 0 ? h('div', { className: 'td-hint' }, t('noOutput')) : h('div', null, output)
        )
      }

      function renderCommands() {
        const activeRun = commandRunning !== null
          ? commandRunning
          : (commandsData !== null && commandsData.active !== null && commandsData.active !== undefined
            ? commandsData.active
            : null)
        let body = null
        if (commandsError !== '') {
          body = h('div', { className: 'td-warning-card', role: 'alert' },
            t('commandsLoadFailed') + ': ' + commandsError)
        } else if (commandsData === null) {
          body = h('div', { className: 'td-hint', role: 'status' }, t('loading'))
        } else {
          const commands = Array.isArray(commandsData.commands) ? commandsData.commands : []
          const makeTargets = Array.isArray(commandsData.makeTargets) ? commandsData.makeTargets : []
          const config = commandsData.commandsConfig || {}
          const makefile = commandsData.makefile || {}
          const configInvalid = config.state === 'invalid'
          const disabled = commandsActive || commandStopping || commandsLoading
            || commandsData.shellAvailable === false
          const groups = [
            { key: 'test', label: t('commandsTests') },
            { key: 'check', label: t('commandsChecks') },
            { key: 'infra', label: t('commandsInfra') },
          ]
          const groupNodes = groups.map(function (group) {
            const items = commands.filter(function (command) { return command.group === group.key })
              .map(function (command) {
                return h('li', { key: command.id, className: 'td-command' },
                  h('div', { className: 'td-command-head' },
                    h('span', { className: 'td-command-name' }, command.label),
                    h('span', { className: 'td-badge' }, command.id)
                  ),
                  command.description
                    ? h('div', { className: 'td-command-desc' }, command.description)
                    : null,
                  h('div', { className: 'td-command-line' },
                    h('span', { className: 'td-mono td-command-cmd' }, command.command),
                    h('span', null, t('timeout') + ': ' + command.timeoutMs + ' ms')
                  ),
                  h('div', { className: 'td-command-actions' },
                    h('button', {
                      type: 'button',
                      className: 'td-button td-button-small',
                      onClick: function () { runConfigured(command) },
                      disabled: disabled,
                      'aria-label': t('run') + ': ' + command.label,
                    }, t('run'))
                  )
                )
              })
            if (items.length === 0) return null
            return h('div', { key: group.key, className: 'td-command-group' },
              h('h3', { className: 'td-command-group-title' }, group.label),
              h('ul', { className: 'td-command-list', role: 'list' }, items)
            )
          })
          const makeItems = makeTargets.map(function (target) {
            return h('li', { key: target.target, className: 'td-make-item' },
              h('div', null,
                h('div', { className: 'td-mono td-make-target' }, target.target),
                target.description
                  ? h('div', { className: 'td-make-desc' }, target.description)
                  : null
              ),
              h('div', { className: 'td-make-actions' },
                h('button', {
                  type: 'button',
                  className: 'td-button td-button-small',
                  onClick: function () { runMakeTarget(target) },
                  disabled: disabled,
                  'aria-label': t('run') + ': make ' + target.target,
                }, t('run'))
              )
            )
          })
          const makeSection = makeTargets.length > 0
            ? h('details', { className: 'td-make-details', open: makeTargets.length <= 10 },
              h('summary', null, t('makeTargets') + ' (' + makeTargets.length + ')'),
              makefile.truncated
                ? h('div', { className: 'td-hint' }, t('makeTargetsTruncated'))
                : null,
              h('ul', { className: 'td-make-list', role: 'list', tabIndex: 0, 'aria-label': t('makeTargets') }, makeItems)
            )
            : (makefile.state === 'invalid'
              ? null
              : makefile.state === 'missing'
                ? h('div', { className: 'td-hint' }, t('makefileMissing'))
                : h('div', { className: 'td-hint' }, t('makeTargetsEmpty')))
          body = h('div', null,
            h('div', { className: 'td-row' },
              h('span', { className: 'td-label' }, t('commandsFile') + ':'),
              h('span', { className: 'td-mono' }, config.filePath || '—')
            ),
            configInvalid
              ? h('div', { className: 'td-warning-card', role: 'alert' },
                t('commandsConfigInvalid') + ': ' + (Array.isArray(config.errors) ? config.errors.join('; ') : ''))
              : null,
            makefile.state === 'invalid'
              ? h('div', { className: 'td-warning-card', role: 'alert' },
                t('makefileInvalid') + ': ' + (Array.isArray(makefile.errors) ? makefile.errors.join('; ') : ''))
              : null,
            commandsData.shellAvailable === false
              ? h('div', { className: 'td-warning-card', role: 'status' }, t('shellUnavailable'))
              : null,
            activeRun !== null
              ? h('div', { className: 'td-command-active' },
                h('div', { role: 'status', 'aria-live': 'polite' }, t('running') + ': ' + activeRun.label),
                h('div', { className: 'td-command-meta td-mono' }, activeRun.command),
                h('div', {
                  className: 'td-progress',
                  role: 'progressbar',
                  'aria-label': t('running') + ': ' + activeRun.label,
                }, h('span', null)),
                h('div', { className: 'td-command-actions' },
                  h('button', {
                    type: 'button',
                    className: 'td-button td-button-small',
                    onClick: stopCommand,
                    disabled: commandStopping,
                  }, commandStopping ? t('stopping') : t('stop'))
                )
              )
              : null,
            !configInvalid && commands.length === 0
              ? h('div', { className: 'td-hint' }, t('commandsEmpty'))
              : null,
            groupNodes.some(Boolean) ? h('div', null, groupNodes) : null,
            makeSection
          )
        }
        return h('section', {
          className: 'td-commands',
          'aria-labelledby': 'td-commands-title',
        },
        h('h2', { id: 'td-commands-title', className: 'td-section-title' }, t('commandsTitle')),
        body,
        commandError === ''
          ? null
          : h('div', { className: 'td-warning-card', role: 'alert' },
            t('commandRunFailed') + ': ' + commandError),
        renderCommandResult()
        )
      }

      function renderSpecs() {
        let body = null
        if (specsLoading) {
          body = h('div', { className: 'td-hint', role: 'status' }, t('loading'))
        } else if (specsError !== '') {
          body = h('div', { className: 'td-warning', role: 'alert' }, t('specsFailed') + ': ' + specsError)
        } else if (specs !== null) {
          const specList = Array.isArray(specs.specs) ? specs.specs : []
          body = h('div', null,
            h('div', { className: 'td-row' },
              h('span', { className: 'td-label' }, t('specsRoots') + ':'),
              h('span', { className: 'td-mono' }, (Array.isArray(specs.roots) ? specs.roots : []).join(', ') || '—')
            ),
            Array.isArray(specs.errors) && specs.errors.length > 0
              ? h('ul', { className: 'td-warning-list' },
                specs.errors.map(function (message, index) {
                  return h('li', { key: index }, message)
                }))
              : null,
            specList.length === 0
              ? h('div', { className: 'td-hint' }, t('specsEmpty'))
              : h('ul', { className: 'td-spec-list', role: 'list' },
                specList.map(function (spec) {
                  return h('li', { key: spec.path, className: 'td-spec' },
                    h('div', { className: 'td-spec-head' },
                      h('h3', { className: 'td-spec-title' }, spec.title || spec.id || spec.path),
                      spec.status ? h('span', { className: 'td-badge' }, spec.status) : null
                    ),
                    h('div', { className: 'td-spec-meta td-mono' }, spec.path),
                    spec.tasks && spec.tasks.total > 0
                      ? h('div', { className: 'td-spec-meta' }, t('tasks') + ' ' + spec.tasks.done + '/' + spec.tasks.total)
                      : null
                  )
                }))
          )
        }
        return h('section', { className: 'td-specs', 'aria-labelledby': 'td-specs-title' },
          h('h2', { id: 'td-specs-title', className: 'td-section-title' }, t('specsTitle')),
          body
        )
      }

      let content = null
      if (workspaces === null) {
        content = h('div', { className: 'td-state', role: 'status' }, t('loading'))
      } else if (workspaces.length === 0) {
        content = workspacesError === '' && teamError === ''
          ? h('div', { className: 'td-state' }, t('noWorkspaces'))
          : null
      } else if (teamLoading && team === null) {
        content = h('div', { className: 'td-state', role: 'status' }, t('loading'))
      } else if (team !== null) {
        const config = team.config || null
        const roles = config && config.roles ? Object.values(config.roles) : []
        const configInfo = h('div', { className: 'td-card' },
          h('div', { className: 'td-row' },
            h('span', { className: 'td-label' }, t('workspace') + ':'),
            h('span', { className: 'td-mono' }, team.workspace.path)
          ),
          h('div', { className: 'td-row' },
            h('span', { className: 'td-label' }, t('configFile') + ':'),
            h('span', { className: 'td-mono' }, team.configPath || team.configFile)
          ),
          config && config.defaultRole
            ? h('div', { className: 'td-row' },
              h('span', { className: 'td-label' }, t('defaultRole') + ':'),
              h('span', null, config.defaultRole))
            : null
        )
        if (team.state === 'missing') {
          content = h('div', null,
            configInfo,
            h('div', { className: 'td-card', style: { marginTop: '12px' } },
              h('div', { className: 'td-state-title' }, t('missingConfig')),
              h('div', { className: 'td-hint' }, t('missingHint'))
            )
          )
        } else if (team.state === 'invalid') {
          content = h('div', null,
            configInfo,
            h('div', { className: 'td-card', style: { marginTop: '12px' } },
              h('div', { className: 'td-state-title' }, t('invalidConfig')),
              h('ul', { className: 'td-errors' },
                (team.errors || []).map(function (message, index) {
                  return h('li', { key: index }, message)
                })
              )
            )
          )
        } else {
          const details = team.details || {}
          const selectionError = typeof team.selectionError === 'string' ? team.selectionError : ''
          const editingRoleData = editingRole === null
            ? null
            : roles.find(function (role) { return role.name === editingRole })
          const editor = editingRoleData === null
            ? null
            : h(ModelEditor, {
              t: t,
              roleName: editingRole,
              rows: draftModels,
              catalog: modelCatalog,
              catalogLoading: modelCatalogLoading,
              catalogError: modelCatalogError,
              saving: saving,
              error: saveError,
              containerRef: editorRef,
              onChange: changeDraftModel,
              onAdd: addDraftModel,
              onRemove: removeDraftModel,
              onMove: moveDraftModel,
              onSave: saveModels,
              onCancel: function () { closeEditor(true) },
            })
          content = h('div', null,
            configInfo,
            selectionError === ''
              ? null
              : h('div', { className: 'td-warning-card', role: 'status' }, t('selectionSettingsError') + ': ' + selectionError),
            editor,
            roles.length === 0
              ? h('div', { className: 'td-state' }, t('rolesEmpty'))
              : h('ul', { className: 'td-roles', role: 'list' },
                roles.map(function (role) {
                  return h(RoleCard, {
                    key: role.name,
                    role: role,
                    detail: details[role.name],
                    isDefault: config.defaultRole === role.name,
                    selectionError: selectionError,
                    saving: saving,
                    isEditing: editingRole === role.name,
                    editorOpen: editingRole !== null,
                    onEdit: function (event) { startEdit(role, event && event.currentTarget) },
                    t: t,
                  })
                })
              )
          )
        }
      } else {
        content = workspacesError === '' && teamError === ''
          ? h('div', { className: 'td-state', role: 'status' }, t('loading'))
          : null
      }

      return h('div', { className: 'td-root' },
        h('style', null, css),
        h('div', { className: 'td-page', 'aria-busy': busy ? 'true' : 'false' },
          h('div', { className: 'td-header' },
            h('div', null,
              h('h1', { id: 'td-page-title', tabIndex: -1, className: 'td-title' }, t('title')),
              h('div', { className: 'td-subtitle' }, t('subtitle'))
            ),
            h('button', {
              type: 'button',
              className: 'td-button',
              onClick: refresh,
              disabled: busy || editingRole !== null,
            }, t('refresh'))
          ),
          errorBox(errorMessage),
          editorNotice === ''
            ? null
            : h('div', { className: 'td-notice', role: 'status', 'aria-live': 'polite' }, editorNotice),
          workspaces !== null && workspaces.length > 0
            ? h('div', { className: 'td-toolbar' },
              h('label', { className: 'td-select-label' },
                h('span', { className: 'td-label' }, t('workspace')),
                h('select', {
                  className: 'td-select',
                  value: workspaceId,
                  onChange: function (event) { selectWorkspace(event.target.value) },
                  disabled: workspacesLoading || saving || editingRole !== null
                    || commandRunning !== null || commandStopping,
                },
                workspaces.map(function (workspace) {
                  return h('option', { key: workspace.id, value: workspace.id }, workspace.title + ' — ' + workspace.path)
                })
                )
              )
            )
            : null,
          content,
          workspaceId !== '' && hasWorkspaces ? renderCommands() : null,
          team !== null && team.state === 'ok' ? renderSpecs() : null,
          h('div', { className: 'td-help' }, t('help'))
        )
      )
    }

    function PipelinePage(props) {
      const t = typeof props.t === 'function' ? props.t : function (key) { return en[key] || key }
      const [workspaces, setWorkspaces] = React.useState(null)
      const workspacesRef = React.useRef(workspaces)
      workspacesRef.current = workspaces
      const [workspaceId, setWorkspaceId] = React.useState(function () {
        try {
          return window.localStorage.getItem('dsh.team.workspaceId') || ''
        } catch (storageError) {
          return ''
        }
      })
      const [workspacesLoading, setWorkspacesLoading] = React.useState(true)
      const [workspacesError, setWorkspacesError] = React.useState('')
      const [pipeline, setPipeline] = React.useState(null)
      const [pipelineLoading, setPipelineLoading] = React.useState(false)
      const [pipelineError, setPipelineError] = React.useState('')
      const [reload, setReload] = React.useState(0)
      const [search, setSearch] = React.useState('')
      const [showDone, setShowDone] = React.useState(false)
      const [stageFilter, setStageFilter] = React.useState('')
      const [preview, setPreview] = React.useState(null)
      const [runsData, setRunsData] = React.useState(null)
      const [runsError, setRunsError] = React.useState('')
      const [runNotice, setRunNotice] = React.useState('')
      const [runActionError, setRunActionError] = React.useState('')
      const [stoppingRunId, setStoppingRunId] = React.useState('')
      const [selectedRole, setSelectedRole] = React.useState('')
      const [intakeOpen, setIntakeOpen] = React.useState(false)
      const [intakeTicket, setIntakeTicket] = React.useState('')
      const [intakeTitle, setIntakeTitle] = React.useState('')
      const [intakeMode, setIntakeMode] = React.useState('full')
      const [intakeType, setIntakeType] = React.useState('auto')
      const [intakeDesc, setIntakeDesc] = React.useState('')
      const [intakeResearch, setIntakeResearch] = React.useState(true)
      const [intakeReport, setIntakeReport] = React.useState(true)
      const [intakeFiles, setIntakeFiles] = React.useState([])
      const [intakeBusy, setIntakeBusy] = React.useState(false)
      const [intakeError, setIntakeError] = React.useState('')
      const intakeRef = React.useRef(null)
      const prevActiveCountRef = React.useRef(0)
      const workspaceIdRef = React.useRef(workspaceId)
      workspaceIdRef.current = workspaceId
      const previewRequestRef = React.useRef(0)
      const previewRef = React.useRef(null)
      const lastFileButtonRef = React.useRef(null)
      const hasWorkspaces = Array.isArray(workspaces) && workspaces.length > 0
      const busy = workspacesLoading || pipelineLoading

      React.useEffect(function () {
        try {
          if (workspaceId === '') window.localStorage.removeItem('dsh.team.workspaceId')
          else window.localStorage.setItem('dsh.team.workspaceId', workspaceId)
        } catch (storageError) {
          // The selection still works for this mount when storage is unavailable.
        }
      }, [workspaceId])

      React.useEffect(function () {
        previewRequestRef.current += 1
        lastFileButtonRef.current = null
        setPreview(null)
        setStageFilter('')
        setPipeline(null)
        setPipelineError('')
        setRunsData(null)
        setRunsError('')
        setRunNotice('')
        setRunActionError('')
        setStoppingRunId('')
        setSelectedRole('')
        setIntakeError('')
        prevActiveCountRef.current = 0
      }, [workspaceId])

      const activeRunsCount = runsData && Array.isArray(runsData.active) ? runsData.active.length : 0

      React.useEffect(function () {
        if (workspaceId === '' || !hasWorkspaces) return undefined
        let cancelled = false
        function loadRuns() {
          fetch('/dsh-team-dashboard/pipeline/runs?workspaceId=' + encodeURIComponent(workspaceId), { credentials: 'same-origin' })
            .then(function (response) {
              return response.json().catch(function () { return {} }).then(function (body) {
                if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
                return body
              })
            })
            .then(function (body) {
              if (cancelled) return
              const nextCount = Array.isArray(body.active) ? body.active.length : 0
              setRunsData(body)
              setRunsError('')
              if (prevActiveCountRef.current > 0 && nextCount === 0) {
                setReload(function (value) { return value + 1 })
              }
              prevActiveCountRef.current = nextCount
            })
            .catch(function (failure) {
              if (!cancelled) setRunsError(failure && failure.message ? failure.message : String(failure))
            })
        }
        loadRuns()
        if (activeRunsCount === 0) return function () { cancelled = true }
        const timer = window.setInterval(loadRuns, 3000)
        return function () {
          cancelled = true
          window.clearInterval(timer)
        }
      }, [workspaceId, hasWorkspaces, reload, activeRunsCount])

      React.useEffect(function () {
        if (intakeOpen && intakeRef.current && typeof intakeRef.current.focus === 'function') {
          intakeRef.current.focus()
        }
      }, [intakeOpen])

      const previewPath = preview === null ? '' : preview.path
      const previewLoading = preview !== null && preview.loading === true

      React.useEffect(function () {
        if (previewLoading && previewRef.current) {
          previewRef.current.focus()
          if (typeof previewRef.current.scrollIntoView === 'function') {
            previewRef.current.scrollIntoView({ block: 'nearest' })
          }
        }
      }, [previewPath, previewLoading])

      React.useEffect(function () {
        let cancelled = false
        if (workspacesRef.current === null) setWorkspacesLoading(true)
        setWorkspacesError('')
        fetch('/dsh-team-dashboard/workspaces', { credentials: 'same-origin' })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function (body) {
            if (cancelled) return
            const list = Array.isArray(body.workspaces) ? body.workspaces : []
            setWorkspaces(list)
            setWorkspaceId(function (previous) {
              return previous !== '' && list.some(function (item) { return item.id === previous })
                ? previous
                : (list.length > 0 ? list[0].id : '')
            })
          })
          .catch(function (loadError) {
            if (cancelled) return
            setWorkspaces(function (previous) { return previous === null ? [] : previous })
            setWorkspacesError(loadError && loadError.message ? loadError.message : String(loadError))
          })
          .finally(function () { if (!cancelled) setWorkspacesLoading(false) })
        return function () { cancelled = true }
      }, [reload])

      React.useEffect(function () {
        if (workspaceId === '' || !hasWorkspaces) {
          setPipeline(null)
          setPipelineError('')
          setPipelineLoading(false)
          return undefined
        }
        let cancelled = false
        setPipelineLoading(true)
        setPipelineError('')
        fetch('/dsh-team-dashboard/pipeline?workspaceId=' + encodeURIComponent(workspaceId), { credentials: 'same-origin' })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function (body) { if (!cancelled) setPipeline(body) })
          .catch(function (loadError) {
            if (cancelled) return
            setPipeline(null)
            setPipelineError(loadError && loadError.message ? loadError.message : String(loadError))
          })
          .finally(function () { if (!cancelled) setPipelineLoading(false) })
        return function () { cancelled = true }
      }, [workspaceId, hasWorkspaces, reload])

      React.useEffect(function () {
        const refreshOnFocus = function () {
          setReload(function (value) { return value + 1 })
        }
        const onVisibility = function () {
          if (document.visibilityState === 'visible') refreshOnFocus()
        }
        window.addEventListener('focus', refreshOnFocus)
        document.addEventListener('visibilitychange', onVisibility)
        return function () {
          window.removeEventListener('focus', refreshOnFocus)
          document.removeEventListener('visibilitychange', onVisibility)
        }
      }, [])

      function refresh() {
        setReload(function (value) { return value + 1 })
      }

      function fileToBase64(file) {
        return new Promise(function (resolve, reject) {
          const reader = new FileReader()
          reader.onload = function () {
            const value = typeof reader.result === 'string' ? reader.result : ''
            const comma = value.indexOf(',')
            resolve(comma >= 0 ? value.slice(comma + 1) : value)
          }
          reader.onerror = function () { reject(new Error('Cannot read ' + file.name)) }
          reader.readAsDataURL(file)
        })
      }

      function appendIntakeFiles(fileList) {
        const incoming = Array.from(fileList || [])
        if (incoming.length === 0) return
        setIntakeFiles(function (previous) {
          return previous.concat(incoming).slice(0, 20)
        })
      }

      function submitIntake(event) {
        event.preventDefault()
        if (intakeBusy || workspaceId === '') return
        const currentWorkspace = workspaceId
        setIntakeBusy(true)
        setIntakeError('')
        setRunNotice('')
        fetch('/dsh-team-dashboard/pipeline/intake', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            workspaceId: currentWorkspace,
            ticket: intakeTicket.trim(),
            title: intakeTitle.trim(),
            mode: intakeMode,
            taskType: intakeType,
            description: intakeDesc,
            research: intakeResearch,
            report: intakeReport,
          }),
        })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(async function (body) {
            const ticket = body.task && body.task.ticket ? body.task.ticket : intakeTicket.trim()
            const failed = []
            for (const file of intakeFiles) {
              try {
                const data = await fileToBase64(file)
                const upload = await fetch('/dsh-team-dashboard/pipeline/attachments', {
                  method: 'POST',
                  credentials: 'same-origin',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({
                    workspaceId: currentWorkspace,
                    ticket: ticket,
                    name: file.name || 'clipboard.png',
                    data: data,
                  }),
                })
                if (!upload.ok) {
                  const errBody = await upload.json().catch(function () { return {} })
                  failed.push((file.name || 'file') + ': ' + (errBody.error || ('HTTP ' + upload.status)))
                }
              } catch (uploadError) {
                failed.push((file.name || 'file') + ': ' + (uploadError && uploadError.message ? uploadError.message : String(uploadError)))
              }
            }
            if (workspaceIdRef.current !== currentWorkspace) return
            setIntakeTicket('')
            setIntakeTitle('')
            setIntakeDesc('')
            setIntakeFiles([])
            setIntakeOpen(false)
            setRunNotice(t('pipelineIntakeCreated') + ': ' + ticket)
            if (failed.length > 0) setIntakeError(t('pipelineIntakeAttachFailed') + ' — ' + failed.join('; '))
            refresh()
          })
          .catch(function (failure) {
            if (workspaceIdRef.current !== currentWorkspace) return
            setIntakeError(failure && failure.message ? failure.message : String(failure))
          })
          .finally(function () {
            if (workspaceIdRef.current === currentWorkspace) setIntakeBusy(false)
          })
      }

      function startPipelineAction(ticket, action, role) {
        if (workspaceId === '' || !ticket) return
        const currentWorkspace = workspaceId
        setRunActionError('')
        setRunNotice('')
        fetch('/dsh-team-dashboard/pipeline/run', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            workspaceId: currentWorkspace,
            ticket: ticket,
            action: action,
            ...(role ? { role: role } : {}),
          }),
        })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function (body) {
            if (workspaceIdRef.current !== currentWorkspace) return
            const label = body.run ? (body.run.ticket + ' · ' + body.run.role) : ticket
            setRunNotice(t('pipelineRunStarted') + ': ' + label)
            refresh()
          })
          .catch(function (failure) {
            if (workspaceIdRef.current !== currentWorkspace) return
            setRunActionError(t('pipelineRunFailed') + ': ' + (failure && failure.message ? failure.message : String(failure)))
          })
      }

      function stopPipelineRun(runId) {
        if (workspaceId === '' || !runId || stoppingRunId !== '') return
        const currentWorkspace = workspaceId
        setStoppingRunId(runId)
        setRunActionError('')
        fetch('/dsh-team-dashboard/pipeline/runs/stop', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ workspaceId: currentWorkspace, runId: runId }),
        })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function () {
            if (workspaceIdRef.current === currentWorkspace) refresh()
          })
          .catch(function (failure) {
            if (workspaceIdRef.current === currentWorkspace) {
              setRunActionError(failure && failure.message ? failure.message : String(failure))
            }
          })
          .finally(function () {
            if (workspaceIdRef.current === currentWorkspace) setStoppingRunId('')
          })
      }

      function renderIntakeForm() {
        if (!intakeOpen) return null
        return h('section', {
          ref: intakeRef,
          tabIndex: -1,
          className: 'td-card td-intake-card',
          'aria-label': t('pipelineNewTask'),
          onPaste: function (event) {
            const files = event.clipboardData && event.clipboardData.files
            if (files && files.length > 0) appendIntakeFiles(files)
          },
        },
        h('div', { className: 'td-preview-head' },
          h('h2', { className: 'td-section-title', style: { margin: 0 } }, t('pipelineNewTask')),
          h('button', {
            type: 'button',
            className: 'td-button td-button-small',
            onClick: function () { setIntakeOpen(false) },
            disabled: intakeBusy,
          }, t('pipelineCloseForm'))
        ),
        h('form', { onSubmit: submitIntake },
          h('div', { className: 'td-form-grid' },
            h('label', { className: 'td-form-field' },
              t('pipelineIntakeTicket'),
              h('input', {
                type: 'text',
                className: 'td-input',
                required: true,
                value: intakeTicket,
                placeholder: 'FS-1234',
                onChange: function (event) { setIntakeTicket(event.target.value) },
              })
            ),
            h('label', { className: 'td-form-field' },
              t('pipelineIntakeTitle'),
              h('input', {
                type: 'text',
                className: 'td-input',
                required: true,
                value: intakeTitle,
                onChange: function (event) { setIntakeTitle(event.target.value) },
              })
            ),
            h('label', { className: 'td-form-field' },
              t('pipelineIntakeMode'),
              h('select', {
                className: 'td-select',
                value: intakeMode,
                onChange: function (event) { setIntakeMode(event.target.value) },
              },
              h('option', { value: 'full' }, t('pipelineModeFull')),
              h('option', { value: 'review' }, t('pipelineModeReview')),
              h('option', { value: 'solo-test' }, t('pipelineModeSoloTest')),
              h('option', { value: 'solo' }, t('pipelineModeSolo'))
              )
            ),
            h('label', { className: 'td-form-field' },
              t('pipelineIntakeType'),
              h('select', {
                className: 'td-select',
                value: intakeType,
                onChange: function (event) { setIntakeType(event.target.value) },
              },
              h('option', { value: 'auto' }, t('pipelineTypeAuto')),
              h('option', { value: 'bug' }, t('pipelineTypeBug')),
              h('option', { value: 'feature' }, t('pipelineTypeFeature'))
              )
            )
          ),
          h('label', { className: 'td-form-field', style: { marginTop: '10px' } },
            t('pipelineIntakeDescription'),
            h('textarea', {
              className: 'td-textarea',
              value: intakeDesc,
              onChange: function (event) { setIntakeDesc(event.target.value) },
            })
          ),
          h('div', { className: 'td-form-checks' },
            h('label', { className: 'td-pipeline-check' },
              h('input', {
                type: 'checkbox',
                checked: intakeResearch,
                onChange: function (event) { setIntakeResearch(event.target.checked) },
              }),
              t('pipelineIntakeResearch')
            ),
            h('label', { className: 'td-pipeline-check' },
              h('input', {
                type: 'checkbox',
                checked: intakeReport,
                onChange: function (event) { setIntakeReport(event.target.checked) },
              }),
              t('pipelineIntakeReport')
            )
          ),
          h('div', {
            className: 'td-file-drop',
            onDragOver: function (event) { event.preventDefault() },
            onDrop: function (event) {
              event.preventDefault()
              if (event.dataTransfer && event.dataTransfer.files) appendIntakeFiles(event.dataTransfer.files)
            },
          },
          h('label', { className: 'td-form-field' },
            t('pipelineIntakeAttachments'),
            h('input', {
              type: 'file',
              multiple: true,
              onChange: function (event) {
                appendIntakeFiles(event.target.files)
                event.target.value = ''
              },
            })
          ),
          h('div', { className: 'td-hint', style: { marginTop: '6px' } }, t('pipelineIntakeDropHint')),
          h('div', { className: 'td-warning' }, t('pipelineIntakePiiWarning')),
          intakeFiles.length > 0
            ? h('ul', { className: 'td-attach-list', role: 'list' },
              intakeFiles.map(function (file, index) {
                return h('li', { key: (file.name || 'file') + '-' + index, className: 'td-attach-item' },
                  h('span', { className: 'td-mono' }, (file.name || 'file') + ' (' + Math.round((file.size || 0) / 1024) + ' KiB)'),
                  h('button', {
                    type: 'button',
                    className: 'td-button td-button-small',
                    onClick: function () {
                      setIntakeFiles(function (previous) { return previous.filter(function (_item, idx) { return idx !== index }) })
                    },
                  }, t('pipelineRemoveFile'))
                )
              }))
            : null
          ),
          intakeError !== '' ? h('div', { className: 'td-warning', role: 'alert', style: { marginTop: '8px' } }, intakeError) : null,
          h('div', { className: 'td-editor-actions' },
            h('button', {
              type: 'submit',
              className: 'td-button',
              disabled: intakeBusy,
            }, intakeBusy ? t('pipelineIntakeSubmitting') : t('pipelineIntakeSubmit'))
          )
        )
        )
      }

      function renderRunsPanel() {
        if (runsData === null && runsError === '') return null
        const active = runsData && Array.isArray(runsData.active) ? runsData.active : []
        const recent = runsData && Array.isArray(runsData.recent) ? runsData.recent : []
        const unavailable = runsData !== null && runsData.agentServiceAvailable === false
        if (!unavailable && active.length === 0 && recent.length === 0 && runsError === '') return null
        return h('section', { className: 'td-card td-runs-panel', 'aria-label': t('pipelineRunsTitle') },
          h('h2', { className: 'td-section-title', style: { margin: 0 } }, t('pipelineRunsTitle')),
          unavailable ? h('div', { className: 'td-warning', role: 'status', style: { marginTop: '6px' } }, t('pipelineAgentsUnavailable')) : null,
          runsError !== '' ? h('div', { className: 'td-warning', role: 'alert', style: { marginTop: '6px' } }, runsError) : null,
          active.length > 0
            ? h('div', { style: { marginTop: '8px' } },
              h('div', { className: 'td-label' }, t('pipelineRunsActive') + ' (' + active.length + ')'),
              h('ul', { className: 'td-runs-list', role: 'list' },
                active.map(function (run) {
                  return h('li', { key: run.id, className: 'td-run-item' },
                    h('span', { className: 'td-mono' }, run.ticket + ' · ' + run.action + ' (' + run.role + ')'),
                    h('button', {
                      type: 'button',
                      className: 'td-button td-button-small',
                      disabled: stoppingRunId === run.id,
                      onClick: function () { stopPipelineRun(run.id) },
                    }, stoppingRunId === run.id ? t('pipelineRunsStopping') : t('pipelineRunsStop'))
                  )
                }))
            )
            : null,
          recent.length > 0
            ? h('div', { style: { marginTop: '8px' } },
              h('div', { className: 'td-label' }, t('pipelineRunsRecent') + ' (' + recent.length + ')'),
              h('ul', { className: 'td-runs-list', role: 'list' },
                recent.slice(0, 5).map(function (run) {
                  return h('li', { key: run.id, className: 'td-run-item' },
                    h('span', { className: 'td-mono' },
                      run.ticket + ' · ' + run.action + ' (' + run.role + ')'
                      + (run.model ? ' · ' + run.model : '')
                      + (run.error ? ' — ' + run.error : '')),
                    h('span', {
                      className: 'td-chip ' + (run.status === 'completed' ? 'td-chip-success' : (run.status === 'stopped' ? 'td-chip-warn' : 'td-chip-error')),
                    }, run.status)
                  )
                }))
            )
            : null
        )
      }

      function closePreview(restoreFocus) {
        previewRequestRef.current += 1
        setPreview(null)
        if (restoreFocus && lastFileButtonRef.current
          && lastFileButtonRef.current.isConnected !== false
          && typeof lastFileButtonRef.current.focus === 'function') {
          lastFileButtonRef.current.focus()
        }
      }

      function openFile(filePath, trigger) {
        const currentWorkspace = workspaceId
        const requestId = previewRequestRef.current + 1
        previewRequestRef.current = requestId
        if (trigger) lastFileButtonRef.current = trigger
        setPreview({ path: filePath, content: '', truncated: false, loading: true, error: '' })
        fetch('/dsh-team-dashboard/pipeline/file?workspaceId=' + encodeURIComponent(currentWorkspace)
          + '&path=' + encodeURIComponent(filePath), { credentials: 'same-origin' })
          .then(function (response) {
            return response.json().catch(function () { return {} }).then(function (body) {
              if (!response.ok) throw new Error(body.error || ('HTTP ' + response.status))
              return body
            })
          })
          .then(function (body) {
            if (workspaceIdRef.current !== currentWorkspace || previewRequestRef.current !== requestId) return
            setPreview({
              path: body.path || filePath,
              content: typeof body.content === 'string' ? body.content : '',
              truncated: body.truncated === true,
              loading: false,
              error: '',
            })
          })
          .catch(function (failure) {
            if (workspaceIdRef.current !== currentWorkspace || previewRequestRef.current !== requestId) return
            setPreview({
              path: filePath,
              content: '',
              truncated: false,
              loading: false,
              error: failure && failure.message ? failure.message : String(failure),
            })
          })
      }

      function metaItem(label, value) {
        return h('div', { className: 'td-pipeline-meta-item' }, h('strong', null, label + ': '), value)
      }

      function renderPreview() {
        if (preview === null) return null
        return h('section', {
          ref: previewRef,
          tabIndex: -1,
          className: 'td-card td-preview-card',
          'aria-label': t('pipelinePreview') + ': ' + preview.path,
          onKeyDown: function (event) {
            if (event.key === 'Escape') {
              event.stopPropagation()
              closePreview(true)
            }
          },
        },
          h('div', { className: 'td-preview-head' },
            h('div', { className: 'td-preview-title td-mono' }, t('pipelinePreview') + ': ' + preview.path),
            h('button', {
              type: 'button',
              className: 'td-button td-button-small',
              onClick: function () { closePreview(true) },
            }, t('pipelineClose'))
          ),
          preview.loading
            ? h('div', { className: 'td-hint', role: 'status' }, t('loading'))
            : preview.error !== ''
              ? h('div', { className: 'td-warning', role: 'alert' }, t('pipelinePreviewFailed') + ': ' + preview.error)
              : h('div', null,
                preview.truncated ? h('div', { className: 'td-warning' }, t('pipelinePreviewTruncated')) : null,
                h('pre', { className: 'td-output', tabIndex: 0 }, preview.content)
              )
        )
      }

      function renderTask(task) {
        const heading = task.spec || task.ticket || '—'
        const files = Array.isArray(task.files) ? task.files : []
        const warnings = Array.isArray(task.warnings) ? task.warnings : []
        return h('li', { key: task.key || heading, className: 'td-pipeline-task' },
          h('div', { className: 'td-pipeline-head' },
            h('div', null,
              h('h3', { className: 'td-pipeline-title' }, heading),
              task.title ? h('div', { className: 'td-pipeline-subtitle' }, task.title) : null
            ),
            h('div', { className: 'td-pipeline-badges' },
              task.hasResearch === true
                ? h('span', { className: 'td-chip td-chip-neutral' }, t('pipelineResearch'))
                : null,
              h('span', {
                className: 'td-chip ' + pipelineStageClass(task.stage),
                title: t('pipelineStage') + ': ' + (task.stage || '—'),
              }, task.stage || '—')
            )
          ),
          h('div', { className: 'td-pipeline-meta' },
            metaItem(t('pipelineTicket'), task.ticket || '—'),
            metaItem(t('pipelineStatus'), task.status || '—'),
            metaItem(t('pipelineCategory'), task.category || '—'),
            metaItem(t('pipelineRisk'), task.risk || '—'),
            metaItem(t('pipelineMode'), task.mode || '—'),
            metaItem(t('pipelineNext'), pipelineNextLabel(t, task.next)),
            metaItem(t('pipelineProgress'), task.tasks ? `${task.tasks.done}/${task.tasks.total}` : '—'),
            h('div', { className: 'td-pipeline-meta-item' },
              h('strong', null, t('pipelineReview') + ': '),
              task.review
                ? h('span', { className: 'td-chip ' + pipelineVerdictClass(task.review.verdict) }, pipelineVerdictText(t, task.review))
                : '—'
            ),
            h('div', { className: 'td-pipeline-meta-item' },
              h('strong', null, t('pipelineTest') + ': '),
              task.test
                ? h('span', { className: 'td-chip ' + pipelineVerdictClass(task.test.verdict) }, pipelineVerdictText(t, task.test))
                : '—'
            )
          ),
          warnings.length === 0
            ? null
            : h('ul', { className: 'td-pipeline-warnings' },
              warnings.map(function (warning, index) {
                return h('li', { key: index }, pipelineWarningText(t, warning))
              })),
          (function () {
            const hasInput = Boolean(task.ticket && files.some(function (file) {
              return file === 'tasks/' + task.ticket + '-team/input.md'
            }))
            if (!hasInput) return null
            const roles = runsData && Array.isArray(runsData.roles) ? runsData.roles : []
            const canRun = Boolean(runsData && runsData.agentServiceAvailable !== false)
            const activeList = runsData && Array.isArray(runsData.active) ? runsData.active : []
            const hasResearcher = roles.includes('researcher')
            const hasAuthor = roles.includes('author')
            const researchBusy = activeList.some(function (run) { return run.ticket === task.ticket && run.action === 'research' })
            const authorBusy = activeList.some(function (run) { return run.action === 'author' })
            const fallbackRole = selectedRole !== '' && roles.includes(selectedRole) ? selectedRole : (roles[0] || '')
            return h('div', { className: 'td-task-actions' },
              hasResearcher
                ? h('button', {
                  type: 'button',
                  className: 'td-button td-button-small',
                  disabled: !canRun || researchBusy,
                  onClick: function () { startPipelineAction(task.ticket, 'research', 'researcher') },
                }, t('pipelineRunResearch'))
                : null,
              hasAuthor
                ? h('button', {
                  type: 'button',
                  className: 'td-button td-button-small',
                  disabled: !canRun || authorBusy,
                  onClick: function () { startPipelineAction(task.ticket, 'author', 'author') },
                }, t('pipelineRunAuthor'))
                : null,
              (!hasResearcher || !hasAuthor) && roles.length > 0
                ? h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } },
                  h('select', {
                    className: 'td-select',
                    'aria-label': t('pipelineRoleSelect'),
                    value: fallbackRole,
                    onChange: function (event) { setSelectedRole(event.target.value) },
                  }, roles.map(function (roleName) {
                    return h('option', { key: roleName, value: roleName }, roleName)
                  })),
                  h('button', {
                    type: 'button',
                    className: 'td-button td-button-small',
                    disabled: !canRun || fallbackRole === '',
                    onClick: function () { startPipelineAction(task.ticket, 'role', fallbackRole) },
                  }, t('pipelineRunRole'))
                )
                : null
            )
          })(),
          h('details', { className: 'td-pipeline-files' },
            h('summary', null, t('pipelineFiles') + ' (' + files.length + ')'),
            files.length === 0
              ? h('div', { className: 'td-hint' }, t('pipelineNoFiles'))
              : h('ul', { className: 'td-file-list', role: 'list' },
                files.map(function (file) {
                  if (file.endsWith('/')) {
                    return h('li', { key: file }, h('span', { className: 'td-file-directory td-mono' }, file))
                  }
                  return h('li', { key: file },
                    h('button', {
                      type: 'button',
                      className: 'td-file-button td-mono',
                      'aria-pressed': preview !== null && preview.path === file ? 'true' : 'false',
                      onClick: function (event) { openFile(file, event.currentTarget) },
                    }, file)
                  )
                }))
          )
        )
      }

      const errorMessage = [workspacesError, pipelineError]
        .filter(function (message) { return message !== '' })
        .join(' | ')
      const errorBox = errorMessage === ''
        ? null
        : h('div', { className: 'td-error-box' },
          h('span', { role: 'alert' }, t('loadFailed') + ': ' + errorMessage),
          h('button', {
            type: 'button',
            className: 'td-button',
            onClick: refresh,
            disabled: busy,
          }, t('retry')))

      const tasks = pipeline && Array.isArray(pipeline.tasks) ? pipeline.tasks : []
      const countStage = function (stage) {
        return tasks.filter(function (task) { return task.stage === stage }).length
      }
      const isOtherStage = function (stage) {
        return stage === '—' || stage === '?'
      }
      const countOther = tasks.filter(function (task) { return isOtherStage(task.stage) }).length
      const matchesStageFilter = function (task) {
        if (stageFilter === '') return true
        if (stageFilter === 'G23') return task.stage === 'G2' || task.stage === 'G3'
        if (stageFilter === 'other') return isOtherStage(task.stage)
        return task.stage === stageFilter
      }
      const needle = search.trim().toLowerCase()
      const visibleTasks = tasks.filter(function (task) {
        if (!matchesStageFilter(task)) return false
        if (stageFilter === '' && !showDone && (task.stage === 'G5' || task.stage === '—')) return false
        if (needle === '') return true
        return ((task.ticket || '') + ' ' + (task.spec || '') + ' ' + (task.title || ''))
          .toLowerCase().includes(needle)
      })
      const pipelineErrors = []
      if (pipeline !== null) {
        if (Array.isArray(pipeline.configErrors)) pipelineErrors.push(...pipeline.configErrors)
        if (Array.isArray(pipeline.errors)) pipelineErrors.push(...pipeline.errors)
      }

      let content = null
      if (workspaces === null) {
        content = h('div', { className: 'td-state', role: 'status' }, t('loading'))
      } else if (workspaces.length === 0) {
        content = workspacesError === '' && pipelineError === ''
          ? h('div', { className: 'td-state' }, t('noWorkspaces'))
          : null
      } else if (pipeline === null) {
        content = pipelineLoading || pipelineError === ''
          ? h('div', { className: 'td-state', role: 'status' }, t('loading'))
          : null
      } else {
        const card = function (key, label, value) {
          const active = stageFilter === key
          return h('button', {
            key: key,
            type: 'button',
            className: 'td-stat-card',
            'aria-pressed': active ? 'true' : 'false',
            onClick: function () { setStageFilter(function (current) { return current === key ? '' : key }) },
          },
          h('div', { className: 'td-stat-label' }, label),
          h('div', { className: 'td-stat-value' }, value)
          )
        }
        content = h('div', null,
          pipelineErrors.length > 0
            ? h('div', { className: 'td-warning-card', role: 'status' },
              h('div', null, t('pipelineErrors')),
              h('ul', { className: 'td-warning-list' },
                pipelineErrors.map(function (message, index) {
                  return h('li', { key: index }, message)
                })))
            : null,
          h('div', { className: 'td-pipeline-summary' },
            card('G0', t('pipelineG0'), countStage('G0')),
            card('G1', t('pipelineG1'), countStage('G1')),
            card('G23', t('pipelineG23'), countStage('G2') + countStage('G3')),
            card('G4', t('pipelineG4'), countStage('G4')),
            card('G5', t('pipelineG5'), countStage('G5')),
            countOther > 0 || stageFilter === 'other' ? card('other', t('pipelineOther'), countOther) : null
          ),
          h('div', { className: 'td-pipeline-controls' },
            h('input', {
              type: 'search',
              className: 'td-input',
              value: search,
              placeholder: t('pipelineSearch'),
              'aria-label': t('pipelineSearch'),
              onChange: function (event) { setSearch(event.target.value) },
            }),
            h('label', { className: 'td-pipeline-check' },
              h('input', {
                type: 'checkbox',
                checked: showDone,
                onChange: function (event) { setShowDone(event.target.checked) },
              }),
              t('pipelineShowDone')
            )
          ),
          renderIntakeForm(),
          renderRunsPanel(),
          runNotice !== '' ? h('div', { className: 'td-notice', role: 'status', 'aria-live': 'polite' }, runNotice) : null,
          runActionError !== '' ? h('div', { className: 'td-warning-card', role: 'alert' }, runActionError) : null,
          intakeError !== '' && !intakeOpen ? h('div', { className: 'td-warning-card', role: 'alert' }, intakeError) : null,
          renderPreview(),
          visibleTasks.length === 0
            ? h('div', { className: 'td-state' }, t('pipelineEmpty'))
            : h('ul', { className: 'td-pipeline-list', role: 'list' }, visibleTasks.map(renderTask))
        )
      }

      return h('div', { className: 'td-root' },
        h('style', null, css),
        h('div', { className: 'td-page', 'aria-busy': busy ? 'true' : 'false' },
          h('div', { className: 'td-header' },
            h('div', null,
              h('h1', { id: 'td-pipeline-title', tabIndex: -1, className: 'td-title' }, t('pipelineTitle')),
              h('p', { className: 'td-subtitle' }, t('pipelineSubtitle'))
            ),
            h('div', { className: 'td-toolbar' },
              h('label', { className: 'td-select-label' },
                h('span', { className: 'td-label' }, t('workspace') + ':'),
                h('select', {
                  className: 'td-select',
                  value: workspaceId,
                  onChange: function (event) {
                    closePreview(false)
                    setWorkspaceId(event.target.value)
                  },
                  disabled: workspacesLoading || !hasWorkspaces,
                }, (Array.isArray(workspaces) ? workspaces : []).map(function (workspace) {
                  return h('option', { key: workspace.id, value: workspace.id }, workspace.title || workspace.path)
                }))
              ),
              h('button', {
                type: 'button',
                className: 'td-button',
                onClick: function () { setIntakeOpen(function (value) { return !value }) },
                disabled: workspaceId === '' || !hasWorkspaces,
              }, t('pipelineNewTask')),
              h('button', {
                type: 'button',
                className: 'td-button',
                onClick: refresh,
                disabled: busy,
              }, t('refresh'))
            )
          ),
          errorBox,
          content,
          h('div', { className: 'td-help' }, t('pipelineHelp'))
        )
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(function () {
          return ctx.locale.addLanguage({ id: 'uk', label: 'Українська', fallback: 'en' })
        }, 'team-dashboard: uk language')
        ctx.effect(function () {
          return ctx.locale.register(NS, { zh: zh, en: en, ru: ru })
        }, 'team-dashboard: dictionaries')
        ctx.effect(function () {
          return ctx.locale.register(NS, 'uk', uk)
        }, 'team-dashboard: uk dictionary')
        const t = ctx.locale.bind(NS)
        ctx.effect(function () {
          return ctx.slots.inject('sidebar.panellist', function () {
            return ctx.slots.register({
              name: 'sidebar.panellist',
              id: PANEL_ID,
              order: 60,
              locale: NS,
              label: function () { return t('panel') },
            }, TeamIcon)
          })
        }, 'team-dashboard: sidebar entry')
        ctx.effect(function () {
          return ctx.slots.inject('main', function () {
            return ctx.slots.register({
              name: 'main',
              key: PANEL_ID,
              locale: NS,
            }, TeamPage)
          })
        }, 'team-dashboard: team page')
        ctx.effect(function () {
          return ctx.slots.inject('sidebar.panellist', function () {
            return ctx.slots.register({
              name: 'sidebar.panellist',
              id: PIPELINE_PANEL_ID,
              order: 61,
              locale: NS,
              label: function () { return t('pipelineTitle') },
            }, PipelineIcon)
          })
        }, 'team-dashboard: AI Pipeline sidebar entry')
        ctx.effect(function () {
          return ctx.slots.inject('main', function () {
            return ctx.slots.register({
              name: 'main',
              key: PIPELINE_PANEL_ID,
              locale: NS,
            }, PipelinePage)
          })
        }, 'team-dashboard: AI Pipeline page')
      },
    }
  },
})
