<#
    SoloCraft — проверка на читы.

    Программа не ищет читы по названиям (самописный чит ни на что не
    похож), а проверяет, что всё запущенное подлинное. Чтобы чит работал,
    ему нужно попасть в игру, и каждый путь проверяется:
      ▪ клиент игры байт в байт тот, что выпустил Mojang (сверка по хешу);
      ▪ каждый мод опубликован (сверка хеша с Modrinth), а у неизвестного
        видно, не запутан ли он и какие в нём классы;
      ▪ все моды, которые игра загрузила при запуске, ещё лежат в папке;
      ▪ к игре не подключены агенты, отладчик и чужие библиотеки (DLL);
      ▪ игра подключена прямо к серверу, а не через посредника;
      ▪ перед проверкой ничего не чистили: удаления программ, модов и
        записей Prefetch видны в журнале файловой системы.
    Названия известных читов — лишь дополнительный слой.

    Чего программа НЕ делает: ничего не удаляет и не меняет, не читает
    память программ, не открывает документы, фото, переписку, браузер и
    пароли. В интернет уходят только запрос адреса solocraft.dat.gg,
    список версий Mojang и отпечатки (хеши) модов в Modrinth: ни имён
    файлов, ни данных о вас. Всё найденное выводится только на экран.

    Запуск — одной командой от имени администратора (её даёт модератор и
    страница solocraftmc.uk/proverka). Программа каждый раз берётся
    заново с сайта.

    [!] — нарушение или очень на него похоже.
    [?] — вопрос: модератор попросит показать и объяснить.
#>

$ErrorActionPreference = 'SilentlyContinue'
# Командлеты берутся только из папки самой Windows: модуль, подложенный
# в «Документы», иначе подменил бы, например, Get-NetTCPConnection.
$env:PSModulePath = Join-Path $PSHOME 'Modules'
$Server = 'solocraft.dat.gg'
$Since = (Get-Date).AddDays(-7)
$Started = Get-Date
$script:Found = New-Object System.Collections.Generic.List[object]
$script:Section = ''
$script:Games = @()
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Title([string]$t, [string]$what) {
    $script:Section = $t
    Write-Host ''
    Write-Host ('━━ ' + $t + ' ') -ForegroundColor Cyan
    if ($what) { Write-Host ('   ' + $what) -ForegroundColor DarkGray }
}
function Red([string]$t) { Write-Host ('  [!] ' + $t) -ForegroundColor Red; $script:Found.Add(@{ Level = '!'; Text = $t; Section = $script:Section }) }
function Yel([string]$t) { Write-Host ('  [?] ' + $t) -ForegroundColor Yellow; $script:Found.Add(@{ Level = '?'; Text = $t; Section = $script:Section }) }
function Good([string]$t) { Write-Host ('  [ok] ' + $t) -ForegroundColor Green }
function Note([string]$t) { Write-Host ('  ' + $t) -ForegroundColor Gray }
# Каждый раздел идёт сам по себе: если в нём что-то сломалось, отчёт
# говорит об этом и идёт дальше, а не обрывается молча.
function Run-Section([string]$t, [string]$what, [scriptblock]$body) {
    Title $t $what
    try { & $body } catch { Yel ('Этот раздел проверен не до конца: ' + $_.Exception.Message) }
}

function Web {
    $wc = New-Object Net.WebClient
    $wc.Headers['User-Agent'] = 'SoloCraft-proverka/2 (solocraftmc.uk)'
    $wc.Encoding = [Text.Encoding]::UTF8
    return $wc
}
function Get-Json([string]$url) { try { return ((Web).DownloadString($url) | ConvertFrom-Json) } catch { return $null } }
function Sha1([string]$path) { try { return (Get-FileHash -Algorithm SHA1 -LiteralPath $path).Hash.ToLowerInvariant() } catch { return '' } }
# В строке запуска лежит ключ входа в аккаунт: его и другие личные поля
# вырезаем до любого разбора и никогда не печатаем.
function Clean([string]$cmd) { return ($cmd -replace '--(accessToken|session|uuid|xuid|clientId|userProperties)\s+\S+', '') }

# Дополнительный слой: названия. Сильные — почти наверняка чит, слабые
# бывают и в честных именах.
$Strong = 'wurst|meteor-?client|liquidbounce|aristois|rusherhack|bleachhack|thunderhack|nursultan|celestial|wexside|akrien|deadcode|minced|neverhook|expensive-?client|wild-?client|doomsday|argon-?client|catlean|vape|slinky|horion|prax|zephyr|killaura|autoclicker|auto-?clicker|op-?auto|gs-?auto|tinytask|freecam|baritone-?client'
# «xray» — чит только внутри игры: в следах Windows это ядро VPN-клиентов
# (v2rayN, Nekoray — xray.exe), их у игроков много.
$GameStrong = 'x-?ray'
$Weak = 'impact|\bdelta\b|future|sigma|\brise\b|inertia|\bdrip\b|entropy|venus|hydra|baritone|inject|loader|clicker|cheat|hack|toolbox|macro|bypass'
# Честные программы, в чьих именах есть те же слова: их вычёркиваем до проверки.
# Виджеты Windows и WebView2, оверлей MSI Afterburner, захват игры в OBS, античиты игр,
# скины в лаунчерах, игры и бенчмарки с такими словами в названии.
$Benign = 'webview2loader|rtsshooksloader|inject-?helper|anti-?cheat|authlib-injector|genshin ?impact|honkai ?impact|futuremark|jetbrains[\\ -]?toolbox|cookie ?clicker|clicker ?heroes|delta ?force|macromed|zephyrus'
function Verdict([string]$text, [bool]$game = $false) {
    $t = $text.ToLowerInvariant() -replace $Benign, ' '
    if ($t -match $Strong -or ($game -and $t -match $GameStrong)) { return 2 }
    if ($t -match $Weak) { return 1 }
    return 0
}
function Say([int]$v, [string]$text) { if ($v -eq 2) { Red $text } elseif ($v -eq 1) { Yel $text } }

# Что умеет чит — так или иначе называется его класс. Это не сигнатура
# конкретного чита, а признак любого: смотрим только у неизвестных модов.
# Сильные бывают только у читов; слабые («reach», «velocity») встречаются
# и в честных модах, поэтому красное — от двух сильных или пяти любых.
$FeatStrong = 'killaura|^aura|antiknockback|autoclick|triggerbot|aimbot|aimassist|scaffold|crystalaura|anchoraura|nuker'
$Features = $FeatStrong + '|reach|velocity|nofall|flyhack|speedhack|^esp|xray|tracers|freecam|criticals|autototem|blink|noslow|autoarmor|fastbreak'
$LoaderLibs = '\\(net\\fabricmc|org\\quiltmc|org\\ow2\\asm|io\\github\\llamalad7|net\\minecraft\\intermediary|net\\minecraftforge|net\\neoforged|cpw\\mods|org\\spongepowered|prismlauncher|polymc|multimc|jars\\newlaunch)\\'

Add-Type -AssemblyName System.IO.Compression.FileSystem
function Entry-Text($zip, [string]$name) {
    $e = $zip.GetEntry($name)
    if (-not $e) { return '' }
    $r = New-Object IO.StreamReader($e.Open())
    try { return $r.ReadToEnd() } finally { $r.Dispose() }
}
# Только оглавления архива и вложенных в него jar: на диск ничего не
# распаковывается. Чит бывает спрятан во вложенном jar честного с виду
# мода, поэтому слова считаем везде, а запутанность — по каждому архиву.
function Look-Inside([string]$jar) {
    $r = @{ Count = 0; Words = @(); Strong = 0; Obf = $false }
    try {
        $zip = [System.IO.Compression.ZipFile]::OpenRead($jar)
        try { Scan-Entries $zip $r 0 } finally { $zip.Dispose() }
    } catch { }
    return $r
}
# Имя мода для загрузчика (то, что Fabric пишет в журнал игры).
function Mod-Ids([string]$jar) {
    $ids = @()
    try {
        $zip = [System.IO.Compression.ZipFile]::OpenRead($jar)
        try { foreach ($m in [regex]::Matches((Entry-Text $zip 'fabric.mod.json') + (Entry-Text $zip 'quilt.mod.json'), '"id"\s*:\s*"([^"]+)"')) { $ids += $m.Groups[1].Value.ToLowerInvariant() } } finally { $zip.Dispose() }
    } catch { }
    return $ids
}
function Scan-Entries($zip, $r, [int]$depth) {
    $count = 0; $short = 0
    foreach ($e in $zip.Entries) {
        if ($depth -eq 0 -and $e.FullName.EndsWith('.jar') -and $e.Length -lt 50MB) {
            try {
                $ms = New-Object IO.MemoryStream
                $s = $e.Open()
                try { $s.CopyTo($ms) } finally { $s.Dispose() }
                $ms.Position = 0
                $inner = New-Object IO.Compression.ZipArchive($ms)
                try { Scan-Entries $inner $r 1 } finally { $inner.Dispose() }
            } catch { }
            continue
        }
        if (-not $e.FullName.EndsWith('.class')) { continue }
        $count++
        $n = [System.IO.Path]::GetFileNameWithoutExtension($e.Name).ToLowerInvariant()
        if ($n.Length -le 2) { $short++ }
        foreach ($w in ($Features -split '\|')) {
            if ($n -match $w -and $r.Words -notcontains $w.Trim('^')) {
                $r.Words += $w.Trim('^')
                if (('|' + $FeatStrong + '|').Contains('|' + $w + '|')) { $r.Strong++ }
            }
        }
    }
    $r.Count += $count
    if ($count -ge 20 -and $short / $count -ge 0.5) { $r.Obf = $true }
}
# Библиотеки, которые лаунчер берёт с Maven Central сам (LWJGL другой
# версии и подобное), узнаём по опубликованному там отпечатку.
function In-Maven([string]$jar) {
    if ($jar -notmatch '\\libraries\\(.+\.jar)$') { return $false }
    $rel = $Matches[1] -replace '\\', '/'
    $sha = ''
    try { $sha = ([string]((Web).DownloadString('https://repo1.maven.org/maven2/' + $rel + '.sha1')) -split '\s+')[0].Trim().ToLowerInvariant() } catch { }
    return ($sha.Length -eq 40 -and $sha -eq (Sha1 $jar))
}
# Журнал игры пишется, пока она запущена: читаем его, не мешая ей.
function Read-Shared([string]$path) {
    try {
        $f = [IO.File]::Open($path, 'Open', 'Read', 'ReadWrite')
        $r = New-Object IO.StreamReader($f, [Text.Encoding]::UTF8)
        try { return $r.ReadToEnd() } finally { $r.Dispose() }
    } catch { return '' }
}

if ($PSVersionTable.PSVersion.Major -lt 5) {
    Write-Host 'Нужен PowerShell 5 или новее (он есть в Windows 10 и 11). Покажите это модератору.' -ForegroundColor Red
    return
}
$IsAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

Write-Host ''
Write-Host '  SoloCraft — проверка на читы' -ForegroundColor Red
Write-Host '  Программа только смотрит: ничего не удаляет, не меняет и никуда не отправляет ваши файлы.' -ForegroundColor Gray
Write-Host '  Не закрывайте окно до конца проверки. Обычно она идёт одну-две минуты.' -ForegroundColor Gray
Write-Host ''
$word = Read-Host '  Напишите слово, которое назвал модератор, и нажмите Enter'
Write-Host ('  Слово проверки: ' + $word + '   Начало: ' + $Started.ToString('dd.MM.yyyy HH:mm:ss')) -ForegroundColor White
if (-not $IsAdmin) { Yel 'Программа запущена без прав администратора, поэтому часть следов (раздел 6) не видна. Модератор попросит запустить её снова через Ctrl+Shift+Enter.' }

# ── 1. Игра ─────────────────────────────────────────────────────────────
Run-Section '1. Запущенная игра' 'Какая игра запущена, из какой папки и не подгружается ли в неё чужой код при старте.' {
    $java = @(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'javaw.exe' -or $_.Name -eq 'java.exe' })
    if ($java.Count -eq 0) { Yel 'Игра не запущена. Зайдите на сервер SoloCraft и запустите проверку снова.' }
    # Агента подсаживают и мимо строки запуска: переменной среды, которую
    # Java читает при каждом запуске.
    $envAgents = @()
    foreach ($v in 'JAVA_TOOL_OPTIONS', '_JAVA_OPTIONS', 'JDK_JAVA_OPTIONS') {
        foreach ($scope in 'User', 'Machine') {
            foreach ($m in [regex]::Matches([string][Environment]::GetEnvironmentVariable($v, $scope), '-javaagent:("[^"]+"|\S+)')) {
                $envAgents += @{ Var = $v; Path = $m.Groups[1].Value.Trim('"') }
            }
        }
    }
    foreach ($p in $java) {
        $cmd = Clean ([string]$p.CommandLine)
        $g = @{ Pid = $p.ProcessId; Ver = '?'; Dir = ''; Jars = @(); Agent = $false; Loader = 'без модов'; Start = $null }
        try { $g.Start = (Get-Process -Id $p.ProcessId).StartTime } catch { }
        if ($cmd -match '--version\s+"?([^"\s]+)') { $g.Ver = $Matches[1] }
        if ($cmd -match '--gameDir\s+"([^"]+)"' -or $cmd -match '--gameDir\s+(\S+)') { $g.Dir = $Matches[1] }
        # Prism и MultiMC передают папку и версию не строкой запуска: папку
        # видно по natives сборки, версию — по имени клиента в -cp.
        if (-not $g.Dir -and $cmd -match '-Djava\.library\.path=(.+?)\\natives(?=["\s;]|$)') {
            foreach ($sub in 'minecraft', '.minecraft') {
                $d = Join-Path $Matches[1] $sub
                if (Test-Path -LiteralPath $d) { $g.Dir = $d; break }
            }
        }
        if ($g.Ver -eq '?' -and $cmd -match 'minecraft-(\d[\w.\-]*?)-client\.jar') { $g.Ver = $Matches[1] }
        if ($cmd -match 'net\.fabricmc') { $g.Loader = 'Fabric' }
        elseif ($cmd -match 'org\.quiltmc') { $g.Loader = 'Quilt' }
        elseif ($cmd -match 'neoforged|minecraftforge|cpw\.mods') { $g.Loader = 'Forge' }
        elseif ($cmd -match 'lunar') { $g.Loader = 'Lunar' }
        elseif ($cmd -match 'feather') { $g.Loader = 'Feather' }
        elseif ($cmd -match 'badlion') { $g.Loader = 'Badlion' }
        elseif ($cmd -match 'optifine|launchwrapper') { $g.Loader = 'OptiFine' }
        Note ('Игра (Java), процесс ' + $g.Pid + ', ' + $g.Loader + ', версия ' + $g.Ver)
        if ($g.Dir) { Note ('Папка игры: ' + $g.Dir) }
        # Аргументы можно вынести в файл (java @файл) — агента ищем и там.
        foreach ($m in [regex]::Matches($cmd, '(?<=\s)@("[^"]+"|\S+)')) {
            $f = $m.Groups[1].Value.Trim('"')
            if (Test-Path -LiteralPath $f -PathType Leaf) {
                Note ('Часть настроек запуска лежит в файле: ' + $f)
                $cmd += ' ' + (Clean ([string](Get-Content -LiteralPath $f -Raw)))
            } else { Yel ('Настройки запуска лежат в файле, которого нет: ' + $f + '. Спросите, что это.') }
        }
        foreach ($m in [regex]::Matches($cmd, '-javaagent:("[^"]+"|\S+)')) {
            $g.Agent = $true
            $agent = $m.Groups[1].Value.Trim('"')
            if ($agent -match 'authlib-injector') { Note ('Агент лаунчера для скинов, это обычное дело: ' + $agent) }
            else { Red ('При запуске в игру подгружается чужой код (-javaagent): ' + $agent) }
        }
        foreach ($e in $envAgents) {
            $g.Agent = $true
            if ($e.Path -match 'authlib-injector') { Note ('Агент для скинов в переменной ' + $e.Var + ': ' + $e.Path) }
            else { Red ('Чужой код подгружается в каждую программу на Java через переменную ' + $e.Var + ': ' + $e.Path) }
        }
        if ($cmd -match 'EnableDynamicAgentLoading') { Yel 'В строке запуска есть ключ EnableDynamicAgentLoading: он прячет предупреждение Java о вколотом агенте. Спросите, зачем он.' }
        foreach ($m in [regex]::Matches($cmd, '-agent(path|lib):("[^"]+"|\S+)')) { Red ('К игре при запуске подключён внешний агент или отладчик: ' + $m.Value) }
        if ($cmd -match '-Dfabric\.addMods=("[^"]+"|\S+)') { Yel ('Моды подгружаются из другой папки (-Dfabric.addMods): ' + $Matches[1].Trim('"') + '. Покажите эту папку.') }
        if ($cmd -match '(?:-cp|-classpath|--class-path)\s+"([^"]+)"' -or $cmd -match '(?:-cp|-classpath|--class-path)\s+(\S+)') {
            $g.Jars = @($Matches[1] -split ';' | Where-Object { $_ -like '*.jar' })
        }
        # Слабые слова здесь бесполезны: «loader» и «inject» есть в строке запуска любого Fabric и authlib-injector.
        if ((Verdict $cmd $true) -eq 2) { Red 'В строке запуска игры есть название чита.' }
        $script:Games += $g
    }
    # Окно игры у процесса с чужим именем: java переименовали, и проверки
    # ниже игры не видят.
    foreach ($w in @(Get-Process | Where-Object { $_.MainWindowTitle -match '^Minecraft\*? \d' })) {
        if (@('javaw', 'java') -notcontains $w.ProcessName.ToLowerInvariant()) {
            Red ('Окно игры «' + $w.MainWindowTitle + '» у процесса ' + $w.ProcessName + ': игра запущена под чужим именем.')
        }
    }
}

# ── 2. Подлинность клиента ──────────────────────────────────────────────
Run-Section '2. Подлинность игры' 'Файл игры и её библиотеки сверяются с оригиналом Mojang по отпечатку.' {
    if ($script:Games.Count -eq 0) { Note 'Игра не запущена, сверять нечего.'; return }
    $manifest = Get-Json 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
    foreach ($g in $script:Games) {
        if ($g.Loader -in @('Forge', 'Lunar', 'Feather', 'Badlion', 'OptiFine')) {
            Yel ('Сборка ' + $g.Loader + ': её клиент пересобран, сверить его с оригиналом нельзя. Подлинность видна по модам и библиотекам.')
            continue
        }
        if (-not $manifest) { Yel 'Нет связи с Mojang, подлинность игры не сверена.'; continue }
        # Версия Minecraft: сам номер или его хвост (fabric-loader-…-1.21.4).
        $cands = @($g.Ver) + @($g.Ver -split '-' | Where-Object { $_ -match '^\d+\.\d+(\.\d+)?$' })
        $entry = $null
        foreach ($c in $cands) { $entry = @($manifest.versions | Where-Object { $_.id -eq $c })[0]; if ($entry) { break } }
        if (-not $entry) { Yel ('Версия ' + $g.Ver + ' неизвестна Mojang, сверить игру нельзя.'); continue }
        $vj = Get-Json $entry.url
        $want = [string]$vj.downloads.client.sha1
        $libs = @{}
        foreach ($l in @($vj.libraries)) {
            $a = $l.downloads.artifact
            if ($a -and $a.path) { $libs[($a.path -replace '/', '\').ToLowerInvariant()] = [string]$a.sha1 }
        }
        if ($g.Jars.Count -eq 0) { Yel 'Файл игры в строке запуска не найден, сверка с Mojang пропущена: модератор посмотрит его сам.'; continue }
        $ok = $false
        foreach ($j in $g.Jars) {
            if ((Get-Item -LiteralPath $j).Length -lt 10MB) { continue }
            if ((Sha1 $j) -eq $want) { $ok = $true; break }
        }
        if ($ok) { Good ('Игра оригинальная, от Mojang (' + $entry.id + ').') }
        else { Red ('Файл игры отличается от оригинала Mojang ' + $entry.id + ': игра изменена.') }
        $badLib = 0
        foreach ($j in $g.Jars) {
            $low = $j.ToLowerInvariant()
            $isMojang = $false
            foreach ($k in $libs.Keys) {
                if ($low.EndsWith($k)) {
                    $isMojang = $true
                    if ((Sha1 $j) -ne $libs[$k]) {
                        # TLauncher и подобные подменяют authlib ради скинов: на
                        # сервере без лицензии это обычное дело, не чит.
                        if ($k -match 'authlib') { Yel ('Библиотека входа authlib не оригинальная (' + (Split-Path $j -Leaf) + '): так делает TLauncher ради скинов. Спросите, какой лаунчер.') }
                        elseif (-not (In-Maven $j)) { Red ('Подменена библиотека игры: ' + (Split-Path $j -Leaf)); $badLib++ }
                    }
                    break
                }
            }
            if ($low -notmatch '\\(libraries|versions|instances|meta|natives)\\') { Yel ('В игру подключён jar из необычного места: ' + $j) }
            # Не библиотека Mojang и не загрузчик модов — значит, лишняя: так
            # встраиваются клиенты вроде Impact, не модом, а библиотекой.
            if ($isMojang -or $low -match $LoaderLibs) { continue }
            if ((Get-Item -LiteralPath $j).Length -ge 10MB) { continue }
            if (In-Maven $j) { continue }
            $in = Look-Inside $j
            if ($in.Strong -ge 2 -or $in.Words.Count -ge 5 -or ($in.Obf -and $in.Words.Count -ge 1)) {
                Red ('В игру встроена библиотека с классами чита: ' + (Split-Path $j -Leaf) + ' (' + ($in.Words -join ', ') + ')')
            } else {
                Yel ('Лишняя библиотека в игре, не от Mojang и не от загрузчика модов: ' + (Split-Path $j -Leaf) + ($(if ($in.Obf) { ', запутана' } else { '' })))
            }
        }
        if ($badLib -eq 0 -and $libs.Count -gt 0) { Good 'Библиотеки Mojang совпадают с оригиналом.' }
    }
}

# ── 3. Подключение ──────────────────────────────────────────────────────
Run-Section '3. Подключение к серверу' 'Игра должна быть подключена прямо к SoloCraft, а не через программу-посредника или второй компьютер.' {
    if ($script:Games.Count -eq 0) { Note 'Игра не запущена, смотреть нечего.'; return }
    $ips = @()
    try { $ips = @([System.Net.Dns]::GetHostAddresses($Server) | ForEach-Object { $_.IPAddressToString }) } catch { }
    if ($ips.Count -eq 0) { Yel ('Не удалось узнать адрес ' + $Server + '. Проверьте интернет.') } else { Note ('Адрес сервера: ' + ($ips -join ', ')) }
    # Хостинг держит на одном адресе много серверов: наш узнаём ещё и по
    # порту из SRV-записи.
    $port = 0
    try {
        $srv = @(Resolve-DnsName -Type SRV ('_minecraft._tcp.' + $Server) -ErrorAction Stop | Where-Object { $_.Type -eq 'SRV' })
        if ($srv.Count -gt 0) { $port = [int]$srv[0].Port }
    } catch { }
    foreach ($g in $script:Games) {
        # 80 и 443 — обращения игры к сайтам (скины, вход): это не сервер.
        $remote = @(Get-NetTCPConnection -OwningProcess $g.Pid -State Established | Where-Object { $_.RemotePort -ne 80 -and $_.RemotePort -ne 443 } | Sort-Object RemoteAddress, RemotePort -Unique)
        if ($remote.Count -eq 0) { Yel 'Игра сейчас не подключена ни к одному серверу. Зайдите на SoloCraft и запустите проверку снова.'; continue }
        foreach ($c in $remote) {
            $ip = [string]$c.RemoteAddress
            if ($ips -contains $ip) {
                if ($port -and $c.RemotePort -ne $port) { Yel ('Игра подключена к адресу хостинга, но на порт ' + $c.RemotePort + ', а у SoloCraft порт ' + $port + ': на этом адресе есть и чужие серверы.') }
                else { Good ('Игра подключена прямо к серверу (' + $ip + ').') }
            } elseif ($ip -match '^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fe80:|fd)') {
                Red ('Игра подключена к ' + $ip + ': это ваш компьютер или ваша домашняя сеть, а не сервер. Так работает чит-посредник или второй компьютер.')
            } elseif ($ip -match '^(25\.|26\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)') {
                Red ('Игра подключена к ' + $ip + ': это сеть Hamachi, Radmin VPN или Tailscale, а не сервер. Так подключаются через посредника или второй компьютер.')
            } else { Yel ('Игра подключена к ' + $ip + ', а это не адрес SoloCraft.') }
        }
    }
}

# ── 4. Модули ───────────────────────────────────────────────────────────
Run-Section '4. Чужой код внутри игры' 'Какие библиотеки (DLL) загружены в процесс игры и не подключены ли к ней агент или отладчик на ходу.' {
    if ($script:Games.Count -eq 0) { Note 'Игра не запущена, смотреть нечего.'; return }
    # Свои библиотеки игры и известные оверлеи (Discord, Steam, OBS,
    # RivaTuner, NVIDIA, Overwolf, Medal). LWJGL распаковывает свои DLL во
    # временную папку — это нормально, их узнаём по имени.
    $okDll = '^(lwjgl.*|glfw.*|openal.*|jemalloc.*|jnidispatch.*|sqlite.*|discordhook.*|gameoverlayrenderer.*|graphics-hook.*|rtsshooks.*|nvspcap.*|overwolf.*|obs-.*|medal.*)\.dll$'
    foreach ($g in $script:Games) {
        $proc = Get-Process -Id $g.Pid
        if (-not $proc) { continue }
        $own = ''; $javaHome = ''
        if ($proc.Path) { $own = Split-Path $proc.Path; $javaHome = Split-Path $own }
        $mods = @($proc.Modules)
        if ($mods.Count -eq 0) { Yel 'Список библиотек игры недоступен: запустите проверку от администратора.'; continue }
        $names = @($mods | ForEach-Object { [System.IO.Path]::GetFileName([string]$_.FileName).ToLowerInvariant() })
        # instrument.dll грузится, только когда к Java подключён агент. Нет
        # его ни в строке запуска, ни в переменных среды — значит, агента
        # подключили к уже запущенной игре: так встраивают чит без модов.
        if ($names -contains 'instrument.dll' -and -not $g.Agent) { Red 'К уже запущенной игре подключили Java-агента (в строке запуска и переменных среды его нет): так встраивают чит в работающую игру.' }
        if ($names -contains 'jdwp.dll') { Red 'К игре подключён отладчик: через него игру меняют на ходу.' }
        $odd = 0
        foreach ($m in $mods) {
            $path = [string]$m.FileName
            if (-not $path) { continue }
            $name = [System.IO.Path]::GetFileName($path).ToLowerInvariant()
            if ($path -like "$env:WINDIR\*") { continue }
            if ($own -and $path -like "$own\*") { continue }
            if ($javaHome -and $path -like "$javaHome\*") { continue }
            if ($path -like '*\natives\*' -or $name -match $okDll) { continue }
            $sig = [string](Get-AuthenticodeSignature -FilePath $path).Status
            if ($sig -eq 'Valid' -and ($path -like "$env:ProgramFiles\*" -or $path -like "${env:ProgramFiles(x86)}\*")) { continue }
            $odd++
            $text = 'Чужая библиотека в игре: ' + $path + ' (подпись: ' + $sig + ')'
            if ((Verdict $path $true) -eq 2 -or ($sig -ne 'Valid' -and $path -match '\\(Temp|Downloads|Загрузки|AppData)\\')) { Red $text } else { Yel $text }
        }
        if ($odd -eq 0) { Good 'Чужих библиотек в игре нет.' }
    }
}

# ── 5. Моды ─────────────────────────────────────────────────────────────
Run-Section '5. Моды, сборки и ресурспаки' 'Моды во всех лаунчерах: опубликованы ли они, что у неизвестных внутри и все ли загруженные моды ещё на месте.' {
    $dirs = @($script:Games | ForEach-Object { $_.Dir }) + @("$env:APPDATA\.minecraft", "$env:APPDATA\.tlauncher", "$env:USERPROFILE\.lunarclient", "$env:APPDATA\.feather")
    foreach ($root in @("$env:APPDATA\PrismLauncher\instances", "$env:APPDATA\PolyMC\instances", "$env:USERPROFILE\curseforge\minecraft\Instances", "$env:APPDATA\ModrinthApp\profiles", "$env:APPDATA\gdlauncher_next\instances")) {
        foreach ($inst in @(Get-ChildItem -LiteralPath $root -Directory)) {
            $d = $inst.FullName
            foreach ($sub in @('.minecraft', 'minecraft')) { if (Test-Path -LiteralPath (Join-Path $d $sub)) { $d = Join-Path $d $sub } }
            $dirs += $d
        }
    }
    $dirs = @($dirs | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -Unique)
    if ($dirs.Count -eq 0) { Note 'Папок игры не найдено.'; return }
    $modsIn = @{}; $all = @()
    foreach ($dir in $dirs) {
        $list = @(Get-ChildItem -LiteralPath (Join-Path $dir 'mods') -Filter *.jar -File -Recurse)
        $modsIn[$dir] = $list
        $all += $list
    }
    $hashOf = @{}
    foreach ($f in $all) { $hashOf[$f.FullName] = Sha1 $f.FullName }
    # Опубликован ли мод: Modrinth узнаёт файл по отпечатку. Самописного
    # чита там нет — он окажется «неизвестным», как его ни назови.
    $public = @{}
    $asked = @($hashOf.Values | Where-Object { $_ } | Select-Object -Unique)
    if ($asked.Count -gt 0) {
        try {
            $body = '{"hashes":["' + ($asked -join '","') + '"],"algorithm":"sha1"}'
            $wc = Web
            $wc.Headers['Content-Type'] = 'application/json'
            $resp = $wc.UploadString('https://api.modrinth.com/v2/version_files', 'POST', $body) | ConvertFrom-Json
            foreach ($prop in $resp.PSObject.Properties) { $public[$prop.Name] = $true }
            Note ('Модов всего: ' + $all.Count + ', из них опубликованных на Modrinth: ' + $public.Count)
        } catch { Yel 'Нет связи с Modrinth, опубликованность модов не проверена.' }
    }
    $shown = @{}
    $idsIn = @{}
    foreach ($dir in $dirs) {
        Write-Host ''
        Note ('Папка: ' + $dir)
        $idsIn[$dir] = @()
        foreach ($f in @($modsIn[$dir])) {
            $h = $hashOf[$f.FullName]
            $idsIn[$dir] += @(Mod-Ids $f.FullName)
            if ($h -and $shown.ContainsKey($h + $f.Name)) { continue }
            if ($h) { $shown[$h + $f.Name] = $true }
            $v = Verdict $f.Name $true
            if ($public.ContainsKey($h)) {
                if ($v -eq 2) { Red ('Мод ' + $f.Name + ' опубликован, но это чит.') } else { Note ('    ' + $f.Name) }
                continue
            }
            $in = Look-Inside $f.FullName
            if ($v -eq 2 -or $in.Strong -ge 2 -or $in.Words.Count -ge 5 -or ($in.Obf -and $in.Words.Count -ge 1)) {
                Red ('Мод ' + $f.Name + ' не опубликован' + ($(if ($in.Obf) { ', запутан' } else { '' })) + ', внутри классы: ' + ($in.Words -join ', '))
            } elseif ($in.Obf -or $in.Words.Count -gt 0 -or $v -eq 1) {
                Yel ('Мод ' + $f.Name + ' не опубликован' + ($(if ($in.Obf) { ', запутан' } else { '' })) + ($(if ($in.Words.Count) { ', внутри классы: ' + ($in.Words -join ', ') } else { '' })) + '. Спросите, откуда он.')
            } else {
                Yel ('Мода ' + $f.Name + ' нет на Modrinth. Спросите, откуда он (бывает с CurseForge).')
            }
        }
        foreach ($ver in @(Get-ChildItem -LiteralPath (Join-Path $dir 'versions') -Directory)) { Say (Verdict $ver.Name $true) ('Сборка: ' + $ver.Name) }
        foreach ($x in @(Get-ChildItem -LiteralPath $dir -Directory)) { Say (Verdict $x.Name $true) ('Папка клиента внутри папки игры: ' + $x.Name) }
        $packs = ''
        $opts = Read-Shared (Join-Path $dir 'options.txt')
        if ($opts -match '(?m)^resourcePacks:(.*)$') { $packs = $Matches[1] }
        $xray = @(Get-ChildItem -LiteralPath (Join-Path $dir 'resourcepacks') | Where-Object { $_.Name -match 'x-?ray' })
        foreach ($r in $xray) { Red ('X-ray ресурспак: ' + $r.Name + ($(if ($packs.Contains($r.Name)) { ', и он включён в игре' } else { '' }))) }
        if ($xray.Count -eq 0 -and $packs -match 'x-?ray') { Red ('В настройках игры включён x-ray ресурспак, которого нет в папке: ' + $packs.Trim()) }
        # Файлы, спрятанные внутри других файлов (альтернативный поток NTFS).
        foreach ($f in @(Get-ChildItem -LiteralPath $dir -File -Recurse -Depth 2)) {
            foreach ($s in @(Get-Item -LiteralPath $f.FullName -Stream *)) {
                if ($s.Stream -ne ':$DATA' -and $s.Stream -ne 'Zone.Identifier' -and $s.Length -gt 1024) { Red ('В файле ' + $f.Name + ' спрятан поток ' + $s.Stream + ' (' + $s.Length + ' байт)') }
            }
        }
    }
    # Fabric и Quilt пишут в журнал игры все моды, загруженные при запуске.
    # Мод, который загрузили, а потом убрали из папки, всё ещё работает в
    # игре, но в папке его уже не найти.
    foreach ($g in $script:Games) {
        if (-not $g.Dir -or $g.Loader -notin @('Fabric', 'Quilt')) { continue }
        $log = Join-Path $g.Dir 'logs\latest.log'
        Write-Host ''
        Note ('Журнал запуска игры: ' + $log)
        $text = Read-Shared $log
        if (-not $text) { Yel 'Журнал запущенной игры (logs\latest.log) не читается: проверить, все ли загруженные моды на месте, нельзя.'; continue }
        # Дата создания журнала врёт (Windows отдаёт новому latest.log дату старого), а дата записи — нет: игра пишет в него всё время.
        if ($g.Start -and (Get-Item -LiteralPath $log).LastWriteTime -lt $g.Start.AddMinutes(-2)) { Yel 'Журнал игры не обновлялся с её запуска: его могли подменить. Спросите, что с ним делали.' }
        if ($text -notmatch '(?ms)Loading \d+ mods:\r?\n(.*?)(?:\r?\n(?![\t ]))') { Yel 'В журнале игры нет списка загруженных модов.'; continue }
        $loaded = @([regex]::Matches($Matches[1], '(?m)^\t- ([a-z0-9_\-]+) ') | ForEach-Object { $_.Groups[1].Value })
        $have = @($idsIn[$g.Dir])
        $mods = @($loaded | Where-Object { $_ -notin @('java', 'minecraft', 'fabricloader', 'mixinextras', 'quilt_loader') })
        $gone = @($mods | Where-Object { $have -notcontains $_ })
        if ($gone.Count -eq 0 -and $mods.Count) { Good ('Все моды из журнала запуска лежат в папке игры: ' + $mods.Count + ' из ' + $mods.Count + '.') }
        foreach ($id in $gone) {
            $t = 'Мод «' + $id + '» загружен при запуске игры, но его файла в папке mods уже нет: так прячут чит, который продолжает работать.'
            if ((Verdict $id $true) -eq 2) { Red $t } else { Yel $t }
        }
    }
}

# ── 6. Следы ────────────────────────────────────────────────────────────
Run-Section '6. Что запускалось и удалялось за 7 дней' 'Windows сама помнит запущенные программы и удалённые файлы. Чистка этих следов перед проверкой тоже видна.' {
    foreach ($name in @((Get-Item 'HKCU:\Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache').Property)) {
        Say (Verdict $name) ('Открывалось: ' + ($name -replace '\.(FriendlyAppName|ApplicationCompany)$', ''))
    }
    $rot = { param([string]$s) -join ($s.ToCharArray() | ForEach-Object { $i = [int]$_; if (($i -ge 65 -and $i -le 77) -or ($i -ge 97 -and $i -le 109)) { [char]($i + 13) } elseif (($i -ge 78 -and $i -le 90) -or ($i -ge 110 -and $i -le 122)) { [char]($i - 13) } else { $_ } }) }
    foreach ($k in @(Get-ChildItem 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\UserAssist' -Recurse | Where-Object { $_.PSChildName -eq 'Count' })) {
        foreach ($name in @($k.Property)) { $plain = & $rot $name; Say (Verdict $plain) ('Запускалось: ' + $plain) }
    }
    if (-not $IsAdmin) { Yel 'Prefetch, журнал файловой системы и журналы Windows пропущены: для них нужен запуск от администратора.'; return }
    $pfAll = @(Get-ChildItem "$env:WINDIR\Prefetch" -Filter *.pf)
    # Prefetch пишет служба SysMain. Её многие отключают «для FPS» — тогда
    # пустая папка не улика, а повод спросить. Включён и пуст — чистили.
    $sysmain = Get-Service -Name SysMain
    $setting = [int](Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management\PrefetchParameters').EnablePrefetcher
    $pfOn = $setting -gt 0 -and $sysmain -and [string]$sysmain.StartType -ne 'Disabled'
    if (-not $pfOn) { Yel 'Prefetch выключен (служба SysMain или настройка): Windows не записывает, что запускалось. Его отключают «для FPS», но и для обхода проверок. Спросите, когда и зачем.' }
    elseif ($pfAll.Count -lt 10) { Red 'Prefetch включён, но почти пуст: его чистили.' }
    foreach ($f in @($pfAll | Where-Object { $_.LastWriteTime -gt $Since })) {
        $n = $f.BaseName -replace '-[0-9A-F]{8}$', ''
        Say (Verdict $n) ('Запускалось ' + $f.LastWriteTime.ToString('dd.MM HH:mm') + ': ' + $n)
    }
    # BAM: полные пути к запускавшимся программам со временем. Запускалось
    # недавно, а файла уже нет — вопрос, как его ни назови. Путь записан
    # как \Device\HarddiskVolumeN\…: остаток пробуем на каждом диске.
    $letters = @([System.IO.DriveInfo]::GetDrives() | Where-Object { $_.DriveType -eq 'Fixed' } | ForEach-Object { $_.Name.Substring(0, 2) })
    foreach ($k in @(Get-ChildItem 'HKLM:\SYSTEM\CurrentControlSet\Services\bam\State\UserSettings')) {
        $values = Get-ItemProperty -LiteralPath $k.PSPath
        foreach ($name in @($k.Property)) {
            if ($name -notlike '\Device\*') { continue }
            $data = $values.$name
            if (-not ($data -is [byte[]]) -or $data.Length -lt 8) { continue }
            $when = [DateTime]::FromFileTime([BitConverter]::ToInt64($data, 0))
            if ($when -lt $Since) { continue }
            $rest = $name -replace '^\\Device\\HarddiskVolume\d+', ''
            $path = $name; $alive = $false
            foreach ($l in $letters) { if (Test-Path -LiteralPath ($l + $rest)) { $alive = $true; $path = $l + $rest; break } }
            $v = Verdict $path
            if ($v -gt 0) { Say $v ('Запускалось ' + $when.ToString('dd.MM HH:mm') + ': ' + $path) }
            # Установщики распаковываются во временную папку с длинным именем в скобках и сами себя удаляют.
            elseif (-not $alive -and $rest -match '\.exe$' -and $rest -notmatch '\\Temp\\\{[0-9A-Fa-f-]+\}\\|\\Package Cache\\') { Yel ('Запускалось ' + $when.ToString('dd.MM HH:mm') + ' и удалено: ' + $rest) }
        }
    }
    # Журнал файловой системы помнит удаления и после чистки корзины. Он
    # ограничен (обычно 32 МБ), читаем его целиком через быстрый фильтр.
    Note 'Читаю журнал файловой системы, это может занять до минуты...'
    $lines = @(& cmd /c 'fsutil usn readjournal C: csv | findstr /i /c:".exe" /c:".jar" /c:".dll" /c:".ahk" /c:".pf"')
    if ($lines.Count -eq 0) { Yel 'Журнал файловой системы пуст или не читается: его могли удалить. Спросите.' }
    # Номер журнала — время его создания: журнал, созданный заново на этой
    # неделе, значит, что прежний со следами удалений стёрли.
    $q = (& cmd /c 'fsutil usn queryjournal C:') -join ' '
    if ($q -match '0x([0-9a-fA-F]{16})') {
        $born = [DateTime]::FromFileTime([Convert]::ToInt64($Matches[1], 16))
        $installed = (Get-CimInstance Win32_OperatingSystem).InstallDate
        if ($installed -and [Math]::Abs(($born - $installed).TotalHours) -lt 24) { Note ('Журнал файловой системы ведётся с установки Windows (' + $installed.ToString('dd.MM.yyyy') + ').') }
        elseif ($born -gt $Since) {
            $text = 'Журнал файловой системы создан заново ' + $born.ToString('dd.MM HH:mm') + ': так стирают следы удалений. Спросите, что делали.'
            if (((Get-Date) - $born).TotalHours -lt 3) { Red $text } else { Yel $text }
        }
    }
    $gone = New-Object System.Collections.Generic.List[string]
    $pfByMinute = @{}
    foreach ($line in $lines) {
        if ($line -notmatch '^\d+,"([^"]+)",\d+,(0x[0-9a-fA-F]+),"[^"]*","([^"]*)"') { continue }
        $file = $Matches[1]; $reason = [Convert]::ToInt64($Matches[2], 16); $stamp = $Matches[3]
        if (($reason -band 0x200) -eq 0) { continue }
        if ($file -notmatch '\.(exe|jar|dll|ahk|pf)$') { continue }
        $when = [DateTime]::MinValue
        if ([DateTime]::TryParse($stamp, [ref]$when) -and $when -lt $Since) { continue }
        if ($file -like '*.pf') {
            # Windows и сама удаляет старые записи, по одной. Десяток за
            # минуту — это уже чистка.
            $minute = $stamp.Substring(0, [Math]::Min(16, $stamp.Length))
            $pfByMinute[$minute] = 1 + [int]$pfByMinute[$minute]
            continue
        }
        $gone.Add($stamp + '  ' + $file)
    }
    Note ('Удалено программ, библиотек и модов за неделю: ' + $gone.Count)
    foreach ($minute in $pfByMinute.Keys) {
        if ($pfByMinute[$minute] -lt 10) { continue }
        $t = [DateTime]::MinValue
        $text = 'Prefetch чистили: ' + $minute + ' за минуту удалено записей: ' + $pfByMinute[$minute]
        if ([DateTime]::TryParse($minute, [ref]$t) -and ((Get-Date) - $t).TotalHours -lt 3) { Red $text } else { Yel $text }
    }
    $last = @($gone | Select-Object -Last 15)
    if ($last.Count -gt 0) { Note 'Последние удалённые (свежие внизу):' }
    foreach ($entry in $last) { $v = Verdict $entry; if ($v -gt 0) { Say $v ('Удалено: ' + $entry) } else { Note ('    удалено: ' + $entry) } }
    foreach ($q in @(@{ LogName = 'System'; Id = 104 }, @{ LogName = 'Security'; Id = 1102 })) {
        $q.StartTime = $Since
        foreach ($e in @(Get-WinEvent -FilterHashtable $q -MaxEvents 5)) { Yel ('Журнал Windows очищали ' + $e.TimeCreated.ToString('dd.MM HH:mm')) }
    }
    foreach ($d in @(Get-CimInstance Win32_SystemDriver | Where-Object { $_.State -eq 'Running' -and $_.PathName })) {
        $path = ($d.PathName -replace '^\\\?\?\\', '' -replace '^\\SystemRoot', $env:WINDIR)
        if ($path -like "$env:WINDIR\*") { continue }
        if ([string](Get-AuthenticodeSignature -FilePath $path).Status -ne 'Valid') { Yel ('Драйвер без подписи: ' + $d.Name + ' — ' + $path) }
    }
}
Run-Section '7. Корзина и загрузки' 'Программы и архивы, удалённые в корзину или скачанные за неделю.' {
    $exts = @('.jar', '.dll', '.exe', '.ahk', '.zip', '.rar', '.7z')
    $bin = (New-Object -ComObject Shell.Application).Namespace(10)
    foreach ($item in @($bin.Items())) {
        $ext = [System.IO.Path]::GetExtension([string]$item.Path).ToLowerInvariant()
        if ($exts -notcontains $ext) { continue }
        $text = 'В корзине (' + [string]$item.ExtendedProperty('System.Recycle.DateDeleted') + '): ' + $item.Name + $ext
        $v = Verdict $item.Name
        if ($v -gt 0) { Say $v $text } else { Note $text }
    }
    # «Загрузки» бывают перенесены на другой диск: путь спрашиваем у Windows.
    $down = ''
    try { $down = (New-Object -ComObject Shell.Application).Namespace('shell:Downloads').Self.Path } catch { }
    if (-not $down) { $down = Join-Path $env:USERPROFILE 'Downloads' }
    foreach ($f in @(Get-ChildItem -LiteralPath $down -File | Where-Object { $_.LastWriteTime -gt $Since -and $exts -contains $_.Extension.ToLowerInvariant() })) {
        $text = 'Скачано ' + $f.LastWriteTime.ToString('dd.MM HH:mm') + ': ' + $f.Name
        $v = Verdict $f.Name
        if ($v -gt 0) { Say $v $text } else { Note $text }
    }
}

# ── 7. Мышь, макросы, обход ─────────────────────────────────────────────
Run-Section '8. Кликеры, макросы и обход проверки' 'Программы, которые жмут за вас, и признаки подготовки к проверке.' {
    $found = 0
    foreach ($n in @(Get-Process | Select-Object -ExpandProperty ProcessName -Unique)) {
        $l = $n.ToLowerInvariant()
        if ($l -match 'autoclick|clicker|tinytask|macrorecorder|pulover') { Red ('Запущен кликер или запись макросов: ' + $n); $found++ }
        elseif ($l -match '^autohotkey') { Yel ('Запущен AutoHotkey: покажите, какой скрипт (' + $n + ').'); $found++ }
        elseif ($l -match '^bloody\d*$|lghub|razer|synapse|steelseries|icue|xmouse') { Yel ('Программа мыши: ' + $n + '. Откройте её и покажите макросы на кнопках.'); $found++ }
        elseif ($l -match '^sbiesvc$|sandboxie') { Yel ('Запущена «песочница» Sandboxie: ' + $n); $found++ }
    }
    # Внешний кликер или чит — отдельная программа; самописная ни на что не
    # похожа, но обычно без подписи и запущена из «Загрузок» или Temp.
    foreach ($p in @(Get-Process | Where-Object { $_.Path -match '\\(Temp|Downloads|Загрузки|Desktop|Рабочий стол)\\' } | Sort-Object Path -Unique)) {
        if ([string](Get-AuthenticodeSignature -FilePath $p.Path).Status -ne 'Valid') { Yel ('Запущена программа без подписи: ' + $p.Path + '. Спросите, что это.'); $found++ }
    }
    $model = [string](Get-CimInstance Win32_ComputerSystem).Model
    if ($model -match 'virtual|vmware|virtualbox|kvm|qemu|hyper-v') { Yel ('Проверка запущена в виртуальной машине: ' + $model); $found++ }
    # Windows держит пути запущенных программ в памяти служб DPS и PcaSvc,
    # даже когда файл удалён, а Prefetch вычищен. Их смотрит модератор
    # руками. Свежая перезагрузка или остановленная служба стирают следы.
    $boot = (Get-CimInstance Win32_OperatingSystem).LastBootUpTime
    if ($boot) {
        $up = [int]((Get-Date) - $boot).TotalMinutes
        if ($up -lt 30) { Yel ('Компьютер перезагружали ' + $up + ' мин. назад: свежая перезагрузка стирает следы в памяти. Спросите зачем.'); $found++ }
        else { Note ('Компьютер работает без перезагрузки ' + [int]($up / 60) + ' ч.') }
    }
    foreach ($svc in @('DPS', 'PcaSvc', 'EventLog')) {
        $s = Get-Service -Name $svc
        if (-not $s) { continue }
        if ([string]$s.Status -ne 'Running') {
            $text = 'Служба ' + $svc + ' остановлена (' + [string]$s.StartType + '): Windows не записывает в неё следы запусков.'
            if ($svc -eq 'EventLog') { Red $text } else { Yel $text }
            $found++
        }
    }
    if ($found -eq 0) { Good 'Кликеров, макросов, песочниц и виртуальной машины не видно.' }
}

# ── Итог ────────────────────────────────────────────────────────────────
$reds = @($script:Found | Where-Object { $_.Level -eq '!' })
$yels = @($script:Found | Where-Object { $_.Level -eq '?' })
Write-Host ''
Write-Host '━━ Итог ' -ForegroundColor Cyan
if ($reds.Count -gt 0) {
    Write-Host ('  Нарушений или очень похожего: ' + $reds.Count) -ForegroundColor Red
    foreach ($f in $reds) { Write-Host ('   [!] ' + (($f.Section.Split(' ')[0] + ' ' + $f.Text).Trim())) -ForegroundColor Red }
} else { Write-Host '  Нарушений не найдено.' -ForegroundColor Green }
if ($yels.Count -gt 0) {
    Write-Host ('  Вопросов к вам: ' + $yels.Count + '. Модератор попросит показать и объяснить:') -ForegroundColor Yellow
    foreach ($f in $yels) { Write-Host ('   [?] ' + (($f.Section.Split(' ')[0] + ' ' + $f.Text).Trim())) -ForegroundColor Yellow }
} else { Write-Host '  Вопросов нет.' -ForegroundColor Green }
Write-Host ''
Write-Host ('  Слово проверки: ' + $word + '   Начало: ' + $Started.ToString('HH:mm:ss') + '   Конец: ' + (Get-Date -Format 'HH:mm:ss') + ($(if ($IsAdmin) { '   С правами администратора' } else { '   Без прав администратора' }))) -ForegroundColor White
Write-Host '  Ничего не удалено и не изменено. Не закрывайте окно, пока модератор не скажет.' -ForegroundColor Gray
Write-Host ''
