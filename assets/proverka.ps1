$ErrorActionPreference = 'SilentlyContinue'
$env:PSModulePath = Join-Path $PSHOME 'Modules'
$Server = 'solocraft.dat.gg'
$ProofPort = 17166
$KeyN = '19Jq5nnAdbR9GxvE0Ogq098HTWR9ouXs6j2NKzEON+YhBMBaoSOlquzH4XJI8YzibfMuaJOGpba5EahCSQ8Eo5Z7z1xbxeLCVaPTpGXEYPNgxTsFfph16MtrFNU26WCVt3csUtRyZjOygrz0/6z7GKDU0/yt0B1bK7fV4y2naEf9V217DYJffrXh1IGoWREoxT66J0AAYYflBHP++a79wLxDCuZa/9Ir04fIiLpncDOyV2wZjIzujqR4dAjDA/l5y5p7w1mzlxb9Vgw2RQhRwnkI2lc9G5c8zoxkUXAlTHiLcOGG04d+LXDkR3CSDZXy4bkejp1DJ8wo/EXYWR+OmQ=='
$KeyE = 'AQAB'
$Command = '-nop -noe(xit)? -ep bypass -c "\[Net\.ServicePointManager\]::SecurityProtocol=3072;iex\(\[Text\.Encoding\]::UTF8\.GetString\(\(New-Object Net\.WebClient\)\.DownloadData\(''https://solocraftmc\.uk/assets/proverka\.ps1''\)\)(\.TrimStart\(\[char\]65279\))?\)"$'
$Since = (Get-Date).AddDays(-7)
$Started = Get-Date
$script:Found = New-Object System.Collections.Generic.List[object]
$script:Section = ''
$script:Games = @()
$script:Lines = New-Object System.Collections.Generic.List[string]
$script:Mods = New-Object System.Collections.Generic.List[object]
$script:Proof = $null
$script:Heard = $false
$script:LogSeen = $false
$script:Procs = 0
$Asked = $Started
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Flat([string]$t) { return ($t -replace '[\x00-\x1f\x7f-\x9f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]', '?') }
function Hide([string]$t) { return ((Flat $t) -replace '(?i)((?:[a-z]:|\\Device\\HarddiskVolume\d+|(?<![^\s"«]))[\\/]users[\\/])[^\\/"]+', '$1***') }
function Keep([string]$t) { $script:Lines.Add([string](Hide $t)) }
function Title([string]$t, [string]$what) {
    $script:Section = $t
    Keep ''; Keep $t
    Write-Host ''
    Write-Host ('━━ ' + $t + ' ') -ForegroundColor Cyan
    if ($what) { Write-Host ('   ' + $what) -ForegroundColor DarkGray }
}
function Red([string]$t) { $t = Flat $t; Keep ('  [!] ' + $t); Write-Host ('  [!] ' + $t) -ForegroundColor Red; $script:Found.Add(@{ Level = '!'; Text = $t; Section = $script:Section }) }
function Yel([string]$t) { $t = Flat $t; Keep ('  [?] ' + $t); Write-Host ('  [?] ' + $t) -ForegroundColor Yellow; $script:Found.Add(@{ Level = '?'; Text = $t; Section = $script:Section }) }
function Good([string]$t) { $t = Flat $t; Keep ('  [ok] ' + $t); Write-Host ('  [ok] ' + $t) -ForegroundColor Green }
function Note([string]$t) { $t = Flat $t; Keep ('  ' + $t); Write-Host ('  ' + $t) -ForegroundColor Gray }
function Here([string]$t) { $t = Flat $t; Write-Host ('  ' + $t) -ForegroundColor Gray }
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
function Post-Json([string]$path, $body, [string]$code = '') {
    try {
        $raw = [Text.Encoding]::UTF8.GetBytes(($body | ConvertTo-Json -Depth 6 -Compress))
        $rq = [Net.HttpWebRequest]::Create('http://' + $Server + ':' + $ProofPort + $path)
        $rq.Method = 'POST'; $rq.ContentType = 'application/json; charset=utf-8'; $rq.ContentLength = $raw.Length
        $rq.Timeout = 40000; $rq.Proxy = $null; $rq.KeepAlive = $false; $rq.ServicePoint.Expect100Continue = $false
        if ($code) { $rq.Headers['X-Check-Code'] = $code }
        $s = $rq.GetRequestStream()
        try { $s.Write($raw, 0, $raw.Length) } finally { $s.Dispose() }
        $rs = $rq.GetResponse()
        try { return ((New-Object IO.StreamReader($rs.GetResponseStream(), [Text.Encoding]::UTF8)).ReadToEnd() | ConvertFrom-Json) } finally { $rs.Dispose() }
    } catch { return $null }
}
function Seal([string]$text) {
    $aes = [Security.Cryptography.Aes]::Create()
    $aes.KeySize = 256; $aes.GenerateKey(); $aes.GenerateIV()
    $mac = New-Object byte[] 32
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($mac)
    $raw = [Text.Encoding]::UTF8.GetBytes($text)
    $enc = $aes.CreateEncryptor().TransformFinalBlock($raw, 0, $raw.Length)
    $all = New-Object byte[] ($aes.IV.Length + $enc.Length)
    [Array]::Copy($aes.IV, 0, $all, 0, $aes.IV.Length); [Array]::Copy($enc, 0, $all, $aes.IV.Length, $enc.Length)
    $keys = New-Object byte[] 64
    [Array]::Copy($aes.Key, 0, $keys, 0, 32); [Array]::Copy($mac, 0, $keys, 32, 32)
    $hm = New-Object Security.Cryptography.HMACSHA256
    $hm.Key = $mac
    $rsa = New-Object Security.Cryptography.RSACryptoServiceProvider
    $rsa.FromXmlString('<RSAKeyValue><Modulus>' + $KeyN + '</Modulus><Exponent>' + $KeyE + '</Exponent></RSAKeyValue>')
    return @{ key = [Convert]::ToBase64String($rsa.Encrypt($keys, $true)); iv = [Convert]::ToBase64String($aes.IV); data = [Convert]::ToBase64String($enc); mac = [Convert]::ToBase64String($hm.ComputeHash($all)) }
}
function Ms([datetime]$d) { return ([DateTimeOffset]$d).ToUnixTimeMilliseconds() }
function Own-Print([string]$salt) {
    $a = ${function:Keep}.Ast
    while ($a.Parent) { $a = $a.Parent }
    $sha = [Security.Cryptography.SHA256]::Create()
    return ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($salt + $a.Extent.Text))) -replace '-', '').ToLowerInvariant()
}
function Read-Log($g, [int]$size, [bool]$tail) {
    if (-not $g.Dir) { return '' }
    try {
        $path = Join-Path $g.Dir 'logs\latest.log'
        $s = New-Object IO.FileStream($path, [IO.FileMode]::Open, [IO.FileAccess]::Read, ([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete))
        try {
            if ($tail -and $s.Length -gt $size) { [void]$s.Seek(-$size, [IO.SeekOrigin]::End) }
            $b = New-Object byte[] $size
            $n = $s.Read($b, 0, $size)
            return [Text.Encoding]::UTF8.GetString($b, 0, $n)
        } finally { $s.Dispose() }
    } catch { return '' }
}
function Log-Live($g) {
    if (-not $g.Dir) { return $false }
    $path = Join-Path $g.Dir 'logs\latest.log'
    if (-not (Test-Path -LiteralPath $path)) { return $false }
    return (-not $g.Start -or [IO.File]::GetLastWriteTime($path) -ge $g.Start.AddSeconds(-5))
}
function Start-Log($g) {
    $text = ''
    if (Log-Live $g) { $text = Read-Log $g 4194304 $false }
    $first = 'Setting user: |Loading \d+ mods:'
    if ($text -match $first -or -not $g.Dir -or -not $g.Start) { return $text }
    foreach ($f in @(Get-ChildItem -LiteralPath (Join-Path $g.Dir 'logs') -Filter *.log.gz -File | Where-Object { $_.LastWriteTime -gt $g.Start.AddSeconds(90) } | Sort-Object LastWriteTime -Descending | Select-Object -First 8)) {
        try {
            $r = New-Object IO.StreamReader((New-Object IO.Compression.GZipStream([IO.File]::OpenRead($f.FullName), [IO.Compression.CompressionMode]::Decompress)), [Text.Encoding]::UTF8)
            try { $b = New-Object char[] 4194304; $old = New-Object string($b, 0, $r.ReadBlock($b, 0, $b.Length)) } finally { $r.Dispose() }
            if ($old -match $first) { return $old }
        } catch { }
    }
    return $text
}
function Sha1([string]$path) { try { return (Get-FileHash -Algorithm SHA1 -LiteralPath $path).Hash.ToLowerInvariant() } catch { return '' } }
function Clean([string]$cmd) { return ($cmd -replace '--(accessToken|session|uuid|xuid|clientId|userProperties)\s+\S+', '') }

$Strong = 'wurst|meteor-?client|liquidbounce|aristois|rusherhack|bleachhack|thunderhack|nursultan|celestial|wexside|akrien|deadcode|minced|neverhook|expensive-?client|wild-?client|doomsday|argon-?client|catlean|vape|slinky|horion|prax|zephyr|killaura|autoclicker|auto-?clicker|op-?auto|gs-?auto|tinytask|freecam|baritone-?client'
$GameStrong = 'x-?ray'
$Weak = 'impact|\bdelta\b|future|sigma|\brise\b|inertia|\bdrip\b|entropy|venus|hydra|baritone|inject|loader|clicker|cheat|hack|toolbox|macro|bypass'
$Benign = 'webview2loader|rtsshooksloader|inject-?helper|anti-?cheat|authlib-injector|genshin ?impact|honkai ?impact|futuremark|jetbrains[\\ -]?toolbox|cookie ?clicker|clicker ?heroes|delta ?force|java-runtime-(alpha|beta|gamma|delta|epsilon)|macromed|zephyrus|atlas[\\ ]?toolbox|(?:down|up|boot|pre)loader|hydra ?launcher'
function Verdict([string]$text, [bool]$game = $false) {
    $t = $text.ToLowerInvariant() -replace $Benign, ' '
    if ($t -match $Strong -or ($game -and $t -match $GameStrong)) { return 2 }
    if ($t -match $Weak) { return 1 }
    return 0
}
function Say([int]$v, [string]$text) { if ($v -eq 2) { Red $text } elseif ($v -eq 1) { Yel $text } }

$FeatStrong = 'killaura|^aura|antiknockback|autoclick|triggerbot|aimbot|aimassist|scaffold|crystalaura|anchoraura|nuker'
$Features = $FeatStrong + '|reach|velocity|nofall|flyhack|speedhack|^esp|xray|tracers|freecam|criticals|autototem|blink|noslow|autoarmor|fastbreak'
$LoaderLibs = '\\(net\\fabricmc|org\\quiltmc|org\\ow2\\asm|io\\github\\llamalad7|net\\minecraft\\intermediary|net\\minecraftforge|net\\neoforged|cpw\\mods|org\\spongepowered|prismlauncher|polymc|multimc|jars\\newlaunch)\\'

$GameLine = '--(gameDir|assetsDir|assetIndex|accessToken|version)\s|net[./\\]minecraft|fabricmc|quiltmc|cpw[./\\]mods|neoforge|minecraftforge|launchwrapper|optifine|lunar|badlion|feather|prismlauncher|polymc|multimc|[\\/]versions[\\/]'
$Launchers = '^(xmcl|x-?minecraft-?launcher|prismlauncher|polymc|multimc|tlauncher|tl|legacy ?launcher|llauncher|sklauncher|atlauncher|gdlauncher|hmcl)[\w.\- ]*\.exe$'

Add-Type -AssemblyName System.IO.Compression.FileSystem
function Entry-Text($zip, [string]$name) {
    $e = $zip.GetEntry($name)
    if (-not $e) { return '' }
    $r = New-Object IO.StreamReader($e.Open())
    try { return $r.ReadToEnd() } finally { $r.Dispose() }
}
function Look-Inside([string]$jar) {
    $r = @{ Count = 0; Words = @(); Strong = 0; Obf = $false }
    try {
        $zip = [System.IO.Compression.ZipFile]::OpenRead($jar)
        try { Scan-Entries $zip $r 0 } finally { $zip.Dispose() }
    } catch { }
    return $r
}
function Known-Agent([string]$jar, [int]$parent, [int]$twins) {
    if ($jar -match 'authlib-injector') {
        $sum = [string](Get-FileHash -Algorithm SHA256 -LiteralPath $jar).Hash
        if (-not $sum) { return 1 }
        $build = ''
        try {
            $zip = [System.IO.Compression.ZipFile]::OpenRead($jar)
            try { if ((Entry-Text $zip 'META-INF/MANIFEST.MF') -match 'Build-Number:\s*(\d+)') { $build = $Matches[1] } } finally { $zip.Dispose() }
        } catch { }
        if ($build) {
            $a = Get-Json ('https://authlib-injector.yushi.moe/artifact/' + $build + '.json')
            if ($a -and [string]$a.checksums.sha256 -eq $sum) { return 2 }
        }
    } elseif ($jar -match '[\\/]theseus-([0-9a-f]{40})\.jar$') {
        $named = $Matches[1]
        $up = Get-Process -Id $parent
        if ($named -eq (Sha1 $jar) -and $twins -eq 1 -and [string]$up.Path -match '\\Modrinth App\.exe$' -and [string](Get-AuthenticodeSignature -FilePath $up.Path).Status -eq 'Valid') { return 2 }
    } else { return 0 }
    if ((Look-Inside $jar).Strong -gt 0) { return 0 }
    return 1
}
function Mod-Ids([string]$jar) {
    $ids = @()
    try {
        $zip = [System.IO.Compression.ZipFile]::OpenRead($jar)
        try { foreach ($m in [regex]::Matches((Entry-Text $zip 'fabric.mod.json') + (Entry-Text $zip 'quilt.mod.json'), '"id"\s*:\s*"([^"]+)"')) { $ids += $m.Groups[1].Value.ToLowerInvariant() } } finally { $zip.Dispose() }
    } catch { }
    return $ids
}
function Mod-Version([string]$jar) {
    try {
        $zip = [System.IO.Compression.ZipFile]::OpenRead($jar)
        try { if ((Entry-Text $zip 'fabric.mod.json') -match '"version"\s*:\s*"([^"]+)"') { return $Matches[1] } } finally { $zip.Dispose() }
    } catch { }
    return ''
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
function In-Maven([string]$jar) {
    if ($jar -notmatch '\\libraries\\(.+\.jar)$') { return $false }
    $rel = $Matches[1] -replace '\\', '/'
    $sha = ''
    try { $sha = ([string]((Web).DownloadString('https://repo1.maven.org/maven2/' + $rel + '.sha1')) -split '\s+')[0].Trim().ToLowerInvariant() } catch { }
    return ($sha.Length -eq 40 -and $sha -eq (Sha1 $jar))
}
function Dll-Entries($zip, [string]$from, $book, $sha, [int]$depth) {
    foreach ($e in $zip.Entries) {
        if ($depth -lt 2 -and $e.FullName.EndsWith('.jar')) {
            try {
                $ms = New-Object IO.MemoryStream
                $s = $e.Open()
                try { $s.CopyTo($ms) } finally { $s.Dispose() }
                $ms.Position = 0
                $inner = New-Object IO.Compression.ZipArchive($ms)
                try { Dll-Entries $inner $from $book $sha ($depth + 1) } finally { $inner.Dispose() }
            } catch { }
        } elseif ($e.FullName -match '\.dll$') {
            $s = $e.Open()
            try { $book[([BitConverter]::ToString($sha.ComputeHash($s)) -replace '-', '').ToLowerInvariant()] = $from } finally { $s.Dispose() }
        }
    }
}
function Dll-Book($jars) {
    $book = @{}
    $sha = [Security.Cryptography.SHA1]::Create()
    foreach ($j in $jars) {
        try {
            $zip = [System.IO.Compression.ZipFile]::OpenRead($j)
            try { Dll-Entries $zip (Split-Path $j -Leaf) $book $sha 0 } finally { $zip.Dispose() }
        } catch { }
    }
    return $book
}
function Read-Shared([string]$path) {
    try {
        $f = [IO.File]::Open($path, 'Open', 'Read', 'ReadWrite')
        $r = New-Object IO.StreamReader($f, [Text.Encoding]::UTF8)
        try { return $r.ReadToEnd() } finally { $r.Dispose() }
    } catch { return '' }
}

$InsideCode = @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

public static class Inside {
    [StructLayout(LayoutKind.Sequential)]
    struct Region { public IntPtr Base, Whole; public uint First; public uint Pad; public IntPtr Size; public uint State, Protect, Type, Pad2; }
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll")] static extern IntPtr VirtualQueryEx(IntPtr h, IntPtr at, out Region r, IntPtr len);
    [DllImport("kernel32.dll")] static extern bool ReadProcessMemory(IntPtr h, IntPtr at, byte[] to, IntPtr len, out IntPtr got);
    [DllImport("kernel32.dll")] static extern IntPtr OpenThread(uint access, bool inherit, int id);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern Microsoft.Win32.SafeHandles.SafeFileHandle CreateFileW(string path, uint access, uint share, IntPtr sec, uint how, uint flags, IntPtr like);
    [DllImport("ntdll.dll")] static extern int NtQueryInformationThread(IntPtr h, int what, out IntPtr at, int len, IntPtr got);

    static IntPtr H;
    public static string Why = "";
    public static List<string> Loaded = new List<string>(), Hard = new List<string>(), Soft = new List<string>(), Twice = new List<string>(), Unread = new List<string>();
    public static readonly SortedDictionary<string, List<string>> Passed = new SortedDictionary<string, List<string>>(StringComparer.Ordinal);
    public static int Threads, Stray, Jars;
    static List<int> By = new List<int>();
    static List<long> At = new List<long>(), Up = new List<long>();
    static readonly Dictionary<long, int> Where = new Dictionary<long, int>();
    static readonly HashSet<string> Files = new HashSet<string>(StringComparer.Ordinal), Rooms = new HashSet<string>(StringComparer.Ordinal), Roots = new HashSet<string>(StringComparer.Ordinal);
    static readonly HashSet<string> Own = new HashSet<string>(StringComparer.Ordinal), OwnRooms = new HashSet<string>(StringComparer.Ordinal), Tools = new HashSet<string>(StringComparer.Ordinal), Prints = new HashSet<string>(StringComparer.Ordinal), Start = new HashSet<string>(StringComparer.Ordinal);
    static bool Layers;

    sealed class Torn : Exception { }

    static byte[] Get(long at, int len) {
        byte[] b = new byte[len]; IntPtr got;
        if (!ReadProcessMemory(H, new IntPtr(at), b, new IntPtr(len), out got) || got.ToInt64() != len) throw new Torn();
        return b;
    }
    static long Ptr(long at) { return BitConverter.ToInt64(Get(at, 8), 0); }
    static int Int(long at) { return BitConverter.ToInt32(Get(at, 4), 0); }
    static string Str(long at) {
        StringBuilder s = new StringBuilder();
        while (s.Length < 200) { byte c = Get(at + s.Length, 1)[0]; if (c == 0) break; s.Append((char)c); }
        return s.ToString();
    }
    static Dictionary<string, long> Exports(long low) {
        long dir = low + Int(low + Int(low + 0x3C) + 24 + 112);
        int n = Int(dir + 24);
        long places = low + Int(dir + 28), names = low + Int(dir + 32), order = low + Int(dir + 36);
        Dictionary<string, long> o = new Dictionary<string, long>(StringComparer.Ordinal);
        for (int i = 0; i < n; i++) {
            long at = low + Int(names + 4L * i);
            if (Get(at, 1)[0] != 'g') continue;
            string s = Str(at);
            if (s.StartsWith("gHotSpotVMStruct", StringComparison.Ordinal)) o[s] = low + Int(places + 4L * BitConverter.ToUInt16(Get(order + 2L * i, 2), 0));
        }
        return o;
    }

    static List<string> Classes(long low) {
        Dictionary<string, long> e = Exports(low), off = new Dictionary<string, long>(StringComparer.Ordinal);
        if (!e.ContainsKey("gHotSpotVMStructs")) throw new NotSupportedException();
        int type = (int)Ptr(e["gHotSpotVMStructEntryTypeNameOffset"]), field = (int)Ptr(e["gHotSpotVMStructEntryFieldNameOffset"]), where = (int)Ptr(e["gHotSpotVMStructEntryOffsetOffset"]);
        int place = (int)Ptr(e["gHotSpotVMStructEntryAddressOffset"]), step = (int)Ptr(e["gHotSpotVMStructEntryArrayStride"]);
        long head = 0;
        for (long at = Ptr(e["gHotSpotVMStructs"]); ; at += step) {
            byte[] b = Get(at, step);
            long t = BitConverter.ToInt64(b, type);
            if (t == 0) break;
            string k = Str(t);
            if (k != "Klass" && k != "ClassLoaderData" && k != "ClassLoaderDataGraph" && k != "Symbol") continue;
            k += "." + Str(BitConverter.ToInt64(b, field));
            off[k] = BitConverter.ToInt64(b, where);
            if (k == "ClassLoaderDataGraph._head") head = BitConverter.ToInt64(b, place);
        }
        int name = (int)off["Klass._name"], next = (int)off["Klass._next_link"], above = (int)off["Klass._super"], len = (int)off["Symbol._length"], body = (int)off["Symbol._body[0]"], span = Math.Max(Math.Max(name, next), above) + 8;
        long first = off["ClassLoaderData._klasses"], loader = off["ClassLoaderData._next"];
        List<string> o = new List<string>();
        By = new List<int>(); At = new List<long>(); Up = new List<long>(); Where.Clear();
        int n = 0;
        for (long c = Ptr(head); c != 0; c = Ptr(c + loader), n++)
            for (long k = Ptr(c + first); k != 0; ) {
                byte[] b = Get(k, span);
                long s = BitConverter.ToInt64(b, name);
                byte[] w = Get(s + body, BitConverter.ToUInt16(Get(s + len, 2), 0));
                if (w.Length > 0 && w[0] != '[') { Where[k] = o.Count; o.Add(Encoding.UTF8.GetString(w)); By.Add(n); At.Add(k); Up.Add(BitConverter.ToInt64(b, above)); }
                if (o.Count > 1000000) throw new Torn();
                k = BitConverter.ToInt64(b, next);
            }
        return o;
    }

    public static bool Look(int pid) {
        Loaded = new List<string>(); Threads = Stray = 0; Why = "";
        long low = 0;
        Process p = Process.GetProcessById(pid);
        foreach (ProcessModule m in p.Modules) if (string.Equals(m.ModuleName, "jvm.dll", StringComparison.OrdinalIgnoreCase)) low = m.BaseAddress.ToInt64();
        H = OpenProcess(0x0410, false, pid);
        try {
            if (H == IntPtr.Zero || low == 0) { Why = "нет доступа к игре"; return false; }
            for (int i = 0; i < 8 && Loaded.Count == 0; i++) {
                try { Loaded = Classes(low); }
                catch (Torn) { Why = "игра меняла список на ходу"; System.Threading.Thread.Sleep(250); }
                catch (NotSupportedException) { Why = "у этой Java нет такого списка"; return false; }
                catch (KeyNotFoundException) { Why = "у этой Java список устроен иначе"; return false; }
            }
            foreach (ProcessThread t in p.Threads) {
                IntPtr h = OpenThread(0x0040, false, t.Id), start; Region r;
                if (h == IntPtr.Zero) continue;
                if (NtQueryInformationThread(h, 9, out start, IntPtr.Size, IntPtr.Zero) == 0 && VirtualQueryEx(H, start, out r, new IntPtr(Marshal.SizeOf(typeof(Region)))) != IntPtr.Zero && r.State == 0x1000) {
                    Threads++;
                    if (r.Type != 0x1000000) Stray++;
                }
                CloseHandle(h);
            }
            return Loaded.Count > 0;
        } finally { if (H != IntPtr.Zero) CloseHandle(H); }
    }

    static readonly HashSet<string> Wide = new HashSet<string>(("com net org io dev me ru de eu gg xyz top cc fr co tv app info uk us pl nl cz se no fi it es br cn jp kr au ca ch at be by ua kz biz pro one moe page site link live fun games team club wtf lol sh gay cat").Split(' '), StringComparer.Ordinal);

    static string Room(string n) { int i = n.LastIndexOf('/'); return i > 0 ? n.Substring(0, i) : ""; }
    static string Root(string room) {
        int i = room.IndexOf('/');
        if (i < 0 || !Wide.Contains(room.Substring(0, i))) return i < 0 ? room : room.Substring(0, i);
        int j = room.IndexOf('/', i + 1);
        return j < 0 ? room : room.Substring(0, j);
    }

    static void File(string name) { if (Files.Add(name)) { string r = Room(name); if (r != "" && Rooms.Add(r)) Roots.Add(Root(r)); } }

    static string Inner(string n) {
        n = n.Substring(0, n.Length - 6);
        int m = n.StartsWith("META-INF/versions/", StringComparison.Ordinal) ? n.IndexOf('/', 18) : -1;
        return m > 0 ? n.Substring(m + 1) : n;
    }

    static void Walk(ZipArchive z, string path, int depth, Action<string> say) {
        Jars++;
        foreach (ZipArchiveEntry e in z.Entries) {
            string n = e.FullName;
            if (n.EndsWith(".class", StringComparison.Ordinal)) say(Inner(n));
            else if (depth < 4 && n.EndsWith(".jar", StringComparison.OrdinalIgnoreCase)) {
                try {
                    if (e.Length > 100L << 20) throw new InvalidDataException();
                    MemoryStream s = new MemoryStream();
                    using (Stream from = e.Open()) from.CopyTo(s);
                    s.Position = 0;
                    using (ZipArchive inner = new ZipArchive(s, ZipArchiveMode.Read)) Walk(inner, path, depth + 1, say);
                } catch (Exception) { if (!Unread.Contains(path)) Unread.Add(path); }
            }
        }
    }
    static FileStream Read(string path) {
        string p = path.StartsWith(@"\\", StringComparison.Ordinal) ? path : @"\\?\" + path.Replace('/', '\\');
        Microsoft.Win32.SafeHandles.SafeFileHandle h = CreateFileW(p, 0x80000000, 7, IntPtr.Zero, 3, 0, IntPtr.Zero);
        if (h.IsInvalid) throw new IOException();
        return new FileStream(h, FileAccess.Read);
    }

    static bool Open(string path, Action<string> say) {
        try { using (FileStream f = Read(path)) using (ZipArchive z = new ZipArchive(f, ZipArchiveMode.Read)) Walk(z, path, 0, say); return true; }
        catch (Exception) { return false; }
    }

    public static void Fresh() { Files.Clear(); Rooms.Clear(); Roots.Clear(); Own.Clear(); OwnRooms.Clear(); Tools.Clear(); Prints.Clear(); Start.Clear(); Layers = false; Unread = new List<string>(); Jars = 0; }
    public static bool Jar(string path) { bool ok = Open(path, File); if (!ok && !Unread.Contains(path)) Unread.Add(path); return ok; }
    public static bool Has(string name) { return Files.Contains(name); }
    public static bool Loads(string name) { return Loaded.Contains(name); }

    public static int Claim(string path) {
        HashSet<string> want = new HashSet<string>(StringComparer.Ordinal), found = new HashSet<string>(StringComparer.Ordinal);
        foreach (string s in Hard) want.Add(Head(s));
        foreach (string s in Soft) want.Add(Head(s));
        Open(path, delegate(string n) { if (want.Contains(n)) found.Add(n); });
        if (found.Count == 0) return 0;
        Predicate<string> mine = delegate(string s) { return found.Contains(Head(s)); };
        return Hard.RemoveAll(mine) + Soft.RemoveAll(mine);
    }

    static string Word(byte[] s, int at) {
        int e = at;
        while (e < s.Length && s[e] != 0) e++;
        return at < s.Length ? Encoding.UTF8.GetString(s, at, e - at) : "";
    }

    public static bool Java(string image) {
        using (BinaryReader r = new BinaryReader(new FileStream(image, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))) {
            if (r.ReadUInt32() != 0xCAFEDADA) return false;
            r.ReadUInt32(); r.ReadUInt32(); r.ReadUInt32();
            int table = r.ReadInt32(), places = r.ReadInt32(), words = r.ReadInt32();
            r.BaseStream.Seek(28L + 4L * table, SeekOrigin.Begin);
            int[] at = new int[table];
            for (int i = 0; i < table; i++) at[i] = r.ReadInt32();
            byte[] p = r.ReadBytes(places), w = r.ReadBytes(words);
            foreach (int from in at) {
                int o = from; long[] v = new long[8];
                while (o >= 0 && o < p.Length && p[o] >> 3 != 0) {
                    int kind = p[o] >> 3, len = (p[o] & 7) + 1; long x = 0;
                    for (int k = 1; k <= len && o + k < p.Length; k++) x = x << 8 | p[o + k];
                    if (kind < 8) v[kind] = x;
                    o += len + 1;
                }
                if (Word(w, (int)v[4]) == "class") { string room = Word(w, (int)v[2]), one = room + "/" + Word(w, (int)v[3]); Own.Add(one); if (room != "") OwnRooms.Add(room); if (Kit.IsMatch(Word(w, (int)v[1]))) Tools.Add(one); }
            }
            return Own.Count > 1000;
        }
    }

    static readonly Regex Tail = new Regex(@"\+0x([0-9a-f]{1,16})$", RegexOptions.Compiled);
    static readonly Regex Made = new Regex(@"\$\$(Lambda|TypeSwitch|StringConcat|InjectedInvoker)$", RegexOptions.Compiled);
    static readonly Regex Host = new Regex(@"^(.+)_0x([0-9a-f]{16})$", RegexOptions.Compiled);
    static readonly Regex Form = new Regex(@"^java/lang/invoke/LambdaForm\$\w+$", RegexOptions.Compiled);
    static readonly Regex Stub = new Regex(@"^(jdk/internal/foreign/abi/(Downcall|Upcall)Stub|jdk/MHProxy\d+/[\w$]+)$", RegexOptions.Compiled);
    static readonly Regex Event = new Regex(@"/FabricEvent\$(Invoker|Loop|Unrolled\d+)$", RegexOptions.Compiled);
    static readonly Regex Stand = new Regex(@"^((com/sun/proxy|(com/sun/proxy/)?jdk/proxy\d+)|.+)/\$Proxy\d+$", RegexOptions.Compiled);
    static readonly Regex Call = new Regex(@"^jdk/internal/reflect/Generated\w+Accessor\d+$", RegexOptions.Compiled);
    static readonly Regex Boot = new Regex(@"^(java/lang/invoke/BoundMethodHandle\$Species_\w+|jdk/jfr/internal/event/EventWriterFactory)$", RegexOptions.Compiled);
    static readonly Regex Merged = new Regex(@"^(.+)\$(\w+)\$([0-9a-f]{32})$", RegexOptions.Compiled);
    static readonly Regex Args = new Regex(@"^org/spongepowered/asm/synthetic/args/Args\$\d+$", RegexOptions.Compiled);
    static readonly Regex Sugar = new Regex(@"^com/llamalad7/mixinextras/sugar/impl/ref/generated/Local\w*RefImpl$", RegexOptions.Compiled);
    static readonly Regex Emf = new Regex(@"^traben/asm_generated/EMF_ASM_Parsed_\d+$", RegexOptions.Compiled);
    static readonly Regex Dfc = new Regex(@"^com/ishland/c2me/opts/dfc/common/gen/(jvm/)?generated/DfcCompiled_\d+$", RegexOptions.Compiled);
    static readonly Regex Sodium = new Regex(@"^(net/caffeinemc|me/jellysquid)/mods/sodium/client/render/vertex/serializers/generated/VertexSerializer\$Impl\$\w+\$\w+$", RegexOptions.Compiled);
    static readonly Regex Kit = new Regex(@"^jdk\.(attach|compiler|editpad|graal\.compiler|internal\.(ed|jvmstat|le|md|opt)|jartool|javadoc|jconsole|jdeps|jdi|jlink|jpackage|jshell|jstatd|unsupported\.desktop)$", RegexOptions.Compiled);

    static bool Known(string s) { return Files.Contains(s) || Own.Contains(s); }
    static string Head(string n) { int i = n.IndexOf("$$", StringComparison.Ordinal); if (i > 0) n = n.Substring(0, i); Match m = Merged.Match(n); return m.Success ? m.Groups[1].Value : n; }
    static bool Game(string room) { return room == "net/minecraft" || room.StartsWith("net/minecraft/", StringComparison.Ordinal) || room.StartsWith("com/mojang/", StringComparison.Ordinal); }
    static string Above(int i) { int j; return Where.TryGetValue(Up[i], out j) ? Loaded[j] : ""; }
    static bool Printed(string print) {
        if (Prints.Count == 0) using (MD5 md5 = MD5.Create()) foreach (string s in Files) {
            if (s.IndexOf('$') < 0) continue;
            byte[] b = md5.ComputeHash(Encoding.UTF8.GetBytes(s));
            b[6] = (byte)(b[6] & 0x0F | 0x30); b[8] = (byte)(b[8] & 0x3F | 0x80);
            Prints.Add(BitConverter.ToString(b).Replace("-", "").ToLowerInvariant());
        }
        return Prints.Contains(print);
    }

    static bool Woven(string n) { Match m = Merged.Match(n); return m.Success && Known(m.Groups[1].Value) && Printed(m.Groups[3].Value); }
    static bool Bare(int i, out string n) {
        string s = Loaded[i];
        Match m = Tail.Match(s);
        n = s;
        if (!m.Success) return false;
        string bare = s.Substring(0, m.Index), d = m.Groups[1].Value;
        if (d.Length == 16 ? Convert.ToInt64(d, 16) != At[i] : !Made.IsMatch(bare) && !Form.IsMatch(bare)) return false;
        n = bare;
        return true;
    }
    static bool Hosted(string head, int boot) {
        Match m = Host.Match(head);
        int j; string n;
        return m.Success && Where.TryGetValue(Convert.ToInt64(m.Groups[2].Value, 16), out j) && Bare(j, out n) && n == m.Groups[1].Value && (Known(n) || Rule(j, n, true, boot) != null);
    }
    static string Rule(int i, string n, bool hidden, int boot) {
        string room = Room(n);
        if (hidden) {
            Match m = Made.Match(n);
            if (m.Success) { string head = n.Substring(0, m.Index); return Known(head) || Woven(head) || Hosted(head, boot) ? "Java внутри известных классов" : null; }
            if (Form.IsMatch(n) || Stub.IsMatch(n)) return "Java";
            if (Game(room) || !Rooms.Contains(room)) return null;
            if (Event.IsMatch(n)) return "события Fabric";
            if (n == "org/lwjgl/system/JNIBindingsImpl") return "LWJGL";
            for (int d = n.IndexOf('$', room.Length + 1); d > 0; d = n.IndexOf('$', d + 1)) if (Known(n.Substring(0, d))) return "скрытые классы модов";
            return null;
        }
        Match p = Stand.Match(n);
        if (p.Success && Above(i) == "java/lang/reflect/Proxy" && (p.Groups[2].Success || Rooms.Contains(room) || OwnRooms.Contains(room))) return "Java";
        if (Call.IsMatch(n) && Above(i).StartsWith("jdk/internal/reflect/", StringComparison.Ordinal) || Boot.IsMatch(n) && By[i] == boot) return "Java";
        if (Woven(n)) return "Mixin внутри известных классов";
        if (Args.IsMatch(n) && Above(i) == "org/spongepowered/asm/mixin/injection/invoke/arg/Args" || Sugar.IsMatch(n) && Rooms.Contains("com/llamalad7/mixinextras/sugar/impl/ref")) return "Mixin";
        if (Emf.IsMatch(n) && Rooms.Contains("traben/entity_model_features")) return "анимации мобов Entity Model Features";
        if (Sodium.IsMatch(n) && Rooms.Contains(Room(room))) return "отрисовка Sodium";
        if (Dfc.IsMatch(n) && Rooms.Contains("com/ishland/c2me/opts/dfc/common/gen")) return "генерация мира C2ME";
        return null;
    }
    static void Strangers(int boot) {
        Dictionary<int, List<string>> held = new Dictionary<int, List<string>>();
        HashSet<int> fine = new HashSet<int>();
        int second = -1;
        for (int i = 0; i < Loaded.Count; i++) {
            string s = Loaded[i];
            bool own = Own.Contains(s);
            if (Start.Contains(s)) fine.Add(By[i]);
            if (!own && !Files.Contains(s)) continue;
            List<string> l;
            if (!held.TryGetValue(By[i], out l)) held[By[i]] = l = new List<string>();
            l.Add(s);
            if (own && !Files.Contains(s) && !Tools.Contains(s)) if (By[i] != boot && By[i] > second) second = By[i];
        }
        foreach (KeyValuePair<int, List<string>> h in held) {
            if (h.Key == boot) continue;
            bool big = Layers || fine.Contains(h.Key) || h.Value.Count >= 100;
            foreach (string s in h.Value) {
                bool own = Own.Contains(s) && !Files.Contains(s);
                if (own ? h.Key != second && !(Tools.Contains(s) && big) : !big && h.Key != second) Twice.Add(s);
            }
        }
    }

    public static void Begin(string[] first, bool layers) { foreach (string s in first) Start.Add(s); Layers = layers; }

    public static void Sort() {
        Hard = new List<string>(); Soft = new List<string>(); Twice = new List<string>(); Passed.Clear();
        HashSet<string> seen = new HashSet<string>(StringComparer.Ordinal);
        Dictionary<string, int> owner = new Dictionary<string, int>(StringComparer.Ordinal);
        int at = Loaded.IndexOf("java/lang/Object"), boot = at < 0 ? -1 : By[at];
        for (int i = 0; i < Loaded.Count; i++) {
            string n;
            int first;
            bool hidden = Bare(i, out n);
            string room = Room(n);
            if (!hidden && Game(room)) { if (!owner.TryGetValue(n, out first)) owner[n] = By[i]; else if (first != By[i]) Twice.Add(n); }
            if (Known(n) || !seen.Add(n)) continue;
            string rule = Rule(i, n, hidden, boot);
            if (rule != null) { List<string> l; if (!Passed.TryGetValue(rule, out l)) Passed[rule] = l = new List<string>(); l.Add(n); continue; }
            if (OwnRooms.Contains(room) && !Rooms.Contains(room)) { Twice.Add(n); continue; }
            Match m = Merged.Match(n);
            if (m.Success && m.Groups[3].Value[12] == '4' && Known(m.Groups[1].Value)) { Soft.Add(n); continue; }
            if (room != "" && !Game(room) && Roots.Contains(Root(room))) Soft.Add(n); else Hard.Add(n);
        }
        Strangers(boot);
        Twice = new List<string>(new SortedSet<string>(Twice, StringComparer.Ordinal));
        Hard.Sort(StringComparer.Ordinal); Soft.Sort(StringComparer.Ordinal);
    }
}
'@
function Jars-In([string]$dir) { return @(Get-ChildItem -LiteralPath $dir -Filter *.jar -File -Recurse -Force | Select-Object -ExpandProperty FullName) }
function Few($names) { return (($names | Select-Object -First 8 | ForEach-Object { $n = $_; if ($n.Length -gt 90) { $n.Substring(0, 30) + '…' + $n.Substring($n.Length - 58) } else { $n } }) -join ', ') + $(if (@($names).Count -gt 8) { ' и другие' } else { '' }) }
function Look-Memory($g, [string]$java) {
    if (-not $g.Draws) { Note 'Эта программа на Java ничего не рисует, в неё не играют: её код не сверяю.'; return }
    $image = Join-Path (Split-Path (Split-Path $java)) 'lib\modules'
    if (-not (Test-Path -LiteralPath $image)) { Yel 'Игра запущена на старой Java, список её классов не прочитать. Модератор посмотрит сам.'; return }
    if (-not ('Inside' -as [type])) {
        try { Add-Type -TypeDefinition $InsideCode -ReferencedAssemblies System.IO.Compression, System.IO.Compression.FileSystem, System.Core -ErrorAction Stop }
        catch { Yel ('Windows не дала собрать часть, которая читает классы игры: ' + $_.Exception.Message); return }
    }
    Here 'Сверяю код в памяти игры с её файлами.'
    $ok = $false
    try { $ok = [Inside]::Look($g.Pid) } catch { Keep ('  ' + $_.Exception.Message) }
    if (-not $ok) { Yel ('Прочитать, какой код загружен в игру, не вышло' + $(if ([Inside]::Why) { ': ' + [Inside]::Why } else { '' }) + '. Если проверка запущена не от администратора, запустите её снова через Ctrl+Shift+Enter.'); return }
    [Inside]::Fresh()
    $real = $(if ([Inside]::Loads('net/neoforged/fml/loading/FMLLoader') -or [Inside]::Loads('net/minecraftforge/fml/loading/FMLLoader') -or [Inside]::Loads('cpw/mods/modlauncher/Launcher')) { 'Forge' } elseif ([Inside]::Loads('org/quiltmc/loader/impl/launch/knot/Knot')) { 'Quilt' } elseif ([Inside]::Loads('net/fabricmc/loader/impl/launch/knot/Knot')) { 'Fabric' } else { 'без модов' })
    if ($g.Loader -in @('Forge', 'Quilt', 'Fabric', 'без модов') -and $g.Loader -ne $real) {
        Yel ('По строке запуска игра ' + $(if ($g.Loader -eq 'без модов') { $g.Loader } else { 'с ' + $g.Loader }) + ', а в памяти ' + $(if ($real -eq 'без модов') { 'загрузчика модов нет' } else { $real }) + '. Дальше считаю по памяти.')
        $g.Loader = $real
    }
    [Inside]::Begin([string[]]@($g.First), ($real -eq 'Forge'))
    $mine = @($g.Jars) + @($g.AgentJars) + @($(if ($g.GameJar) { $g.GameJar }))
    foreach ($p in $g.Extra) { if (Test-Path -LiteralPath $p -PathType Container) { $mine += Jars-In $p } else { $mine += $p } }
    if ($g.Dir) { $mine += Jars-In (Join-Path $g.Dir 'mods') }
    $lib = [string](@($g.Jars | Where-Object { $_ -match '\\libraries\\' } | Select-Object -First 1) -replace '(\\libraries)\\.*$', '$1')
    if ($g.Loader -eq 'Forge' -and $lib) { $mine += Jars-In $lib; $lib = '' }
    foreach ($j in ($mine | Select-Object -Unique)) { if ($j -and (Test-Path -LiteralPath $j)) { [void][Inside]::Jar($j) } }
    $read = $false
    try { $read = [Inside]::Java($image) } catch { Keep ('  ' + $_.Exception.Message) }
    if (-not $read) { Yel 'Состав Java, на которой запущена игра, прочитать не вышло, код в памяти игры не сверен. Модератор посмотрит сам.'; return }
    [Inside]::Sort()
    $aside = @()
    if ([Inside]::Hard.Count + [Inside]::Soft.Count -gt 0) {
        Here 'Ищу, откуда взялась часть кода. На медленном диске это около минуты.'
        $rest = @()
        if ($lib) { $rest += Jars-In $lib }
        if ($g.Dir) {
            $rest += @(Get-ChildItem -LiteralPath $g.Dir -Filter *.jar -File -Force | Select-Object -ExpandProperty FullName)
            foreach ($sub in @(Get-ChildItem -LiteralPath $g.Dir -Directory -Force | Where-Object { @('mods', 'saves', 'screenshots', 'logs', 'resourcepacks', 'shaderpacks', 'crash-reports', 'assets', 'libraries', 'versions', 'runtime') -notcontains $_.Name })) { $rest += Jars-In $sub.FullName }
        }
        foreach ($j in ($rest | Where-Object { $mine -notcontains $_ } | Select-Object -Unique)) {
            if ([Inside]::Hard.Count + [Inside]::Soft.Count -eq 0) { break }
            $n = [Inside]::Claim($j)
            if ($n -gt 0) { $aside += ($j + ' (классов ' + $n + ')') }
        }
        if ($aside.Count -gt 0) {
            Yel ('Часть кода игры взята из файлов, которых нет ни в строке запуска, ни в папке модов, файлов ' + $aside.Count + ': ' + (($aside | Select-Object -First 3) -join ', ') + $(if ($aside.Count -gt 3) { ' и другие' } else { '' }) + '. Спросите, что это.')
            foreach ($j in ($aside | Select-Object -Skip 3 -First 40)) { Keep ('    ' + $j) }
        }
    }
    $all = @([Inside]::Hard)
    $hard = @($all | Where-Object { $i = $_.IndexOf('$$'); $i -lt 1 -or $all -notcontains $_.Substring(0, $i) })
    $soft = @([Inside]::Soft)
    foreach ($k in [Inside]::Passed.Keys) { Keep ('  Без файла, так и должно быть: ' + $k + ', классов ' + [Inside]::Passed[$k].Count + ', например ' + (([Inside]::Passed[$k] | Select-Object -First 3) -join ', ')) }
    if ($hard.Count + $soft.Count -gt 1000 -and -not [Inside]::Has('net/minecraft/client/main/Main')) { Yel ('Из каких файлов собрана игра, лаунчер не показал: не нашлось ' + ($hard.Count + $soft.Count) + ' классов из ' + [Inside]::Loaded.Count + '. Попросите запустить игру другим лаунчером или посмотрите сами.'); return }
    $torn = @([Inside]::Unread)
    $gone = @($g.Jars | Where-Object { -not (Test-Path -LiteralPath $_) })
    if ($gone.Count -gt 0) {
        Yel ('Файлов, с которыми запускали игру, уже нет на месте: ' + $gone.Count + ', например ' + (Few $gone) + '. Спросите, куда они делись.')
        $torn += @($gone | Where-Object { -not [IO.Path]::IsPathRooted($_) })
    }
    if ($real -ne 'без модов' -and $hard.Count -gt 0 -and -not ($g.Dir -and (Test-Path -LiteralPath (Join-Path $g.Dir 'mods')))) {
        Yel 'Папку модов этой игры найти не вышло, сверять код модов не с чем. Попросите показать её.'
        $torn += 'mods'
    }
    if ([Inside]::Unread.Count -gt 0) { Yel ('Прочитать не вышло, файлов ' + [Inside]::Unread.Count + ': ' + (Few ([Inside]::Unread)) + '. Они испорчены или заняты другой программой, код из них сверить не с чем.') }
    if ([Inside]::Twice.Count -gt 0) { Yel ('Код с именами из игры, модов или Java загружен в обход игры: ' + (Few ([Inside]::Twice)) + '. Так его прячут. Модератор посмотрит, что это.') }
    if ($hard.Count + $soft.Count -eq 0) { Good ($(if ($aside -or [Inside]::Twice.Count) { 'Остальной код' } else { 'Весь код' }) + ' в памяти игры взят из её файлов, классов проверено ' + [Inside]::Loaded.Count + '.') }
    if ($hard.Count -gt 0) {
        $bad = (Verdict ($hard -join ' ') $true) -eq 2
        $text = 'В памяти игры есть код, которого нет ни в одном её файле, классов ' + $hard.Count + ': ' + (Few $hard)
        if ($g.Client) { Yel ($text + '. Клиент ' + $g.Client + ' грузит свой код сам, это может быть он. Спросите.') }
        elseif ($torn.Count -gt 0 -and -not $bad) { Yel ($text + '. Возможно, он из файла, который не прочитался. Спросите.') }
        elseif ($hard.Count -ge 3 -or $bad) { Red ($text + '. Так бывает, когда чит вкололи в запущенную игру или убрали его файл уже после запуска.') }
        else { Yel ($text + '. Спросите, какой мод это делает.') }
        foreach ($n in ($hard | Select-Object -First 60)) { Keep ('    ' + $n) }
    }
    if ($soft.Count -gt 0) {
        Yel ('Часть кода собрана на ходу и файла не имеет, классов ' + $soft.Count + ': ' + (Few $soft) + '. Названа она как один из модов в папке, скорее всего это он. Спросите, что он делает.')
        foreach ($n in ($soft | Select-Object -First 60)) { Keep ('    ' + $n) }
    }
    if ([Inside]::Stray -gt 0) { Yel ('В игре работают потоки из памяти, у которой нет файла: ' + [Inside]::Stray + ' из ' + [Inside]::Threads + '. Так прячутся вколотые библиотеки. Модератор посмотрит, что ещё запущено.') }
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
if ([System.Environment]::CommandLine.Trim() -notmatch $Command) { Red 'Программа запущена не той командой, что даёт игра, и верить этому отчёту нельзя. Закройте окно, скопируйте команду в игре или на solocraftmc.uk/proverka и запустите её через Win+R.' }
$word = ''; $code = ''
for ($i = 0; $i -lt 6; $i++) {
    $word = ([string](Read-Host $(if ($i -eq 0) { '  Напишите код из окна в игре (или слово, которое назвал модератор) и нажмите Enter' } else { '  Напишите код ещё раз и нажмите Enter' }))).Trim()
    if (-not $word) { continue }
    $code = $word -replace '[\s-]', ''
    if ($code -notmatch '^\d+$') { $code = ''; break }
    if ($code.Length -ne 6) { Write-Host '  В коде шесть цифр.' -ForegroundColor Yellow; continue }
    $Asked = Get-Date
    $script:Proof = Post-Json '/check/start' @{ code = $code; now = (Ms $Asked) }
    if (-not $script:Proof -or $script:Proof.ok) { break }
    Write-Host ('  ' + $script:Proof.why) -ForegroundColor Yellow
    $script:Proof = $null
}
if ($code -and -not $script:Proof) { Yel 'Сервер не принял код, отчёт сам не уйдёт. Покажите это окно модератору целиком.' }
if ($script:Proof) { Note ('Сервер узнал код. Текст этого отчёта получит администрация SoloCraft, игрок ' + $script:Proof.nick + '.') }
Write-Host ('  Слово проверки: ' + $word + '   Начало: ' + $Started.ToString('dd.MM.yyyy HH:mm:ss')) -ForegroundColor White
if (-not $IsAdmin) { Yel 'Программа запущена без прав администратора, поэтому часть следов (раздел 6) не видна. Модератор попросит запустить её снова через Ctrl+Shift+Enter.' }

Run-Section '1. Запущенная игра' 'Какая игра запущена, из какой папки и не подгружается ли в неё чужой код при старте.' {
    $every = @(Get-CimInstance Win32_Process)
    $script:Procs = $every.Count
    if ($every.Count -eq 0) { Yel 'Windows не показала список запущенных программ, игру программа не нашла. Модератор посмотрит её сам.'; return }
    $java = @($every | Where-Object { $_.Name -eq 'javaw.exe' -or $_.Name -eq 'java.exe' })
    if ($java.Count -eq 0) { Yel 'Игра не запущена. Зайдите на сервер SoloCraft и запустите проверку снова.' }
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
        $title = ''
        try { $title = [string](Get-Process -Id $p.ProcessId).MainWindowTitle } catch { }
        $line = [string]$p.CommandLine
        $hidden = $false
        foreach ($m in [regex]::Matches($line, '(?<=\s)@("[^"]+"|\S+)')) {
            $more = [string](Get-Content -LiteralPath ($m.Groups[1].Value.Trim('"')) -Raw)
            if ($more) { $line += ' ' + $more } else { $hidden = $true }
        }
        $cmd = Clean $line
        $draws = @((Get-Process -Id $p.ProcessId).Modules | Where-Object { $_.ModuleName -match '^(lwjgl|glfw|sdl3|openal|opengl32)' }).Count -gt 0
        if ($cmd -and -not $hidden -and -not $draws -and $line -notmatch $GameLine -and $title -notmatch '^Minecraft') {
            $what = ''
            if ($cmd -match '-jar\s+("[^"]+"|\S+)') { $what = Split-Path ($Matches[1].Trim('"')) -Leaf }
            elseif ($cmd -match '(?:-cp|-classpath|--class-path)\s+(?:"[^"]+"|\S+)(?:\s+-\S+)*\s+([\w.$]+)') { $what = $Matches[1] }
            $say = 'Рядом работает другая программа на Java, процесс ' + $p.ProcessId + $(if ($what) { ': ' + $what } else { '' })
            if ($cmd -match 'crash_?assistant') { Note ($say + '. Это мод Crash Assistant, он собирает отчёты о вылетах.') } else { Yel ($say + '. Спросите, что это.') }
            continue
        }
        $g = @{ Pid = $p.ProcessId; User = ''; Ver = '?'; Dir = ''; Jars = @(); Agent = $false; Loader = 'без модов'; Start = $null; Ipc = 0; Link = 'unknown'; Words = @(); AgentJars = @(); Draws = $draws; Client = ''; Extra = @(); GameJar = ''; First = @() }
        try { $g.Start = (Get-Process -Id $p.ProcessId).StartTime } catch { }
        if ($cmd -match '--version\s+"?([^"\s]+)') { $g.Ver = $Matches[1] }
        if ($cmd -match '"--gameDir=([^"]+)"' -or $cmd -match '--gameDir"?[=\s]+"([^"]+)"' -or $cmd -match '--gameDir"?[=\s]+([^\s"]+)') { $g.Dir = $Matches[1] }
        if (-not $g.Dir -and $cmd -match '-Djava\.library\.path=(.+?)[\\/]natives(?=["\s;]|$)') {
            $home2 = $Matches[1]
            foreach ($sub in $(if ($cmd -match 'org\.multimc|[\\/]MultiMC[\\/]') { '.minecraft', 'minecraft' } else { 'minecraft', '.minecraft' })) {
                $d = Join-Path $home2 $sub
                if (Test-Path -LiteralPath $d) { $g.Dir = $d; break }
            }
        }
        if ($g.Ver -eq '?' -and $cmd -match 'minecraft-(\d[\w.\-]*?)-client\.jar') { $g.Ver = $Matches[1] }
        if ($cmd -match '-Dmodrinth\.internal\.ipc\.port=(\d+)') { $g.Ipc = [int]$Matches[1] }
        if ($cmd -match '[\\/]net[\\/](?:neoforged|minecraftforge)[\\/]|[\\/]cpw[\\/]mods[\\/]|\s"?(?:cpw\.mods|net\.neoforged|net\.minecraftforge)\.') { $g.Loader = 'Forge' }
        elseif ($cmd -match '[\\/]org[\\/]quiltmc[\\/]|\s"?org\.quiltmc\.') { $g.Loader = 'Quilt' }
        elseif ($cmd -match 'net[./\\]fabricmc') { $g.Loader = 'Fabric' }
        elseif ($cmd -match 'lunar') { $g.Loader = 'Lunar' }
        elseif ($cmd -match 'feather') { $g.Loader = 'Feather' }
        elseif ($cmd -match 'badlion') { $g.Loader = 'Badlion' }
        elseif ($cmd -match 'optifine|launchwrapper') { $g.Loader = 'OptiFine' }
        foreach ($c in @(@('Lunar', 'moonsworth[./\\]lunar'), @('Feather', 'digitalingot[./\\]feather'), @('Badlion', 'net[./\\]badlion'), @('LabyMod', 'net[./\\]labymod'))) { if ($cmd -match $c[1]) { $g.Client = $c[0] } }
        $g.First = @([regex]::Matches($cmd, '(?<=\s"?)[\w$]+(?:\.[\w$]+)+(?="?(?:\s|$))') | ForEach-Object { $_.Value -replace '\.', '/' })
        $odd = '(?:fabric|loader)\.(?:addMods|modsFolder|modsDir|gameJarPath(?:\.\w+)?|gameLibraries|classPathGroups|remapClasspathFile)'
        foreach ($m in [regex]::Matches($cmd, ('"-D(' + $odd + ')=([^"]+)"|-D(' + $odd + ')=(?:"([^"]*)"|(\S+))'))) {
            $key = $m.Groups[1].Value + $m.Groups[3].Value
            $value = $m.Groups[2].Value + $m.Groups[4].Value + $m.Groups[5].Value
            if ($key -match 'gameJarPath') { $g.GameJar = $value -replace '/', '\' }
            else {
                foreach ($one in ($value -split ';')) {
                    if ($one -like '@*') { $g.Extra += @(Get-Content -LiteralPath $one.Substring(1)) } elseif ($one) { $g.Extra += ($one -replace '/', '\') }
                }
            }
            Yel ('Ключ -D' + $key + ' велит игре брать ' + $(if ($key -match 'gameJar') { 'саму игру' } else { 'моды или библиотеки' }) + ' из другого места: ' + $value + '. Покажите его.')
        }
        Note ('Игра (Java), процесс ' + $g.Pid + ', ' + $g.Loader + ', версия ' + $g.Ver)
        if ($g.Dir) { Note ('Папка игры: ' + $g.Dir) }
        foreach ($m in [regex]::Matches([string]$p.CommandLine, '(?<=\s)@("[^"]+"|\S+)')) {
            $f = $m.Groups[1].Value.Trim('"')
            if (Test-Path -LiteralPath $f -PathType Leaf) { Note ('Часть настроек запуска лежит в файле: ' + $f) }
            else { Yel ('Настройки запуска лежат в файле, которого нет: ' + $f + '. Спросите, что это.') }
        }
        $agents = @([regex]::Matches($cmd, '"-javaagent:([^"]+)"|-javaagent:(?:"([^"]+)"|(\S+))') | ForEach-Object { ($_.Groups[1].Value + $_.Groups[2].Value + $_.Groups[3].Value) -replace '(?<=\.jar)=.*$', '' })
        foreach ($agent in $agents) {
            $g.Agent = $true
            $g.AgentJars += $agent
            $known = Known-Agent $agent ([int]$p.ParentProcessId) (@($agents | Where-Object { $_ -match 'theseus' }).Count)
            if ($known -eq 2) { Note ('Агент лаунчера, у него так и должно быть: ' + $agent) }
            elseif ($known -eq 1) { Yel ('Агент назван как у лаунчера, но с опубликованным не сверен: ' + $agent + ', отпечаток ' + (Sha1 $agent) + '. Спросите, какой это лаунчер.') }
            else { Red ('При запуске в игру подгружается чужой код (-javaagent): ' + $agent) }
        }
        foreach ($e in $envAgents) {
            $g.Agent = $true
            $g.AgentJars += ($e.Path -replace '(?<=\.jar)=.*$', '')
            $known = Known-Agent ($e.Path -replace '(?<=\.jar)=.*$', '') 0 0
            if ($known -eq 2) { Note ('Агент для скинов в переменной ' + $e.Var + ': ' + $e.Path) }
            elseif ($known -eq 1) { Yel ('Агент в переменной ' + $e.Var + ' назван как у лаунчера, но проверить его не вышло: ' + $e.Path) }
            else { Red ('Чужой код подгружается в каждую программу на Java через переменную ' + $e.Var + ': ' + $e.Path) }
        }
        if ($cmd -match 'EnableDynamicAgentLoading') { Yel 'В строке запуска есть ключ EnableDynamicAgentLoading: он прячет предупреждение Java о вколотом агенте. Спросите, зачем он.' }
        foreach ($m in [regex]::Matches($cmd, '-agent(path|lib):("[^"]+"|\S+)')) { Red ('К игре при запуске подключён внешний агент или отладчик: ' + $m.Value) }
        if ($cmd -match '(-Xbootclasspath/[ap]:|--patch-module[ =])("[^"]+"|\S+)') { Yel ('Игра запущена с ключом, который подмешивает код к самой Java (' + $Matches[1].Trim(' =:') + '): ' + $Matches[2].Trim('"') + '. Покажите этот файл.') }
        if ($cmd -match '(?:-cp|-classpath|--class-path)"?[=\s]+"([^"]+)"' -or $cmd -match '(?:-cp|-classpath|--class-path)"?[=\s]+([^\s"]+)') {
            $g.Jars = @($Matches[1] -split ';' | ForEach-Object { $_ -replace '/', '\' } | ForEach-Object { if ($_ -match '^(.*)\\\*$') { Get-ChildItem -LiteralPath $Matches[1] -Filter *.jar -File | Select-Object -ExpandProperty FullName } elseif ($_ -like '*.jar') { $_ } })
        }
        $g.Dir = $g.Dir -replace '/', '\'
        if ($line -match '--username\s+"?([^"\s]+)') { $g.User = $Matches[1] }
        elseif ((Start-Log $g) -match 'Setting user: (\S+)') { $g.User = $Matches[1] }
        if ((Verdict $cmd $true) -eq 2) { Red 'В строке запуска игры есть название чита.' }
        $script:Games += $g
    }
    foreach ($w in @(Get-Process | Where-Object { $_.MainWindowTitle -match '^Minecraft\*? \d' })) {
        if (@('javaw', 'java') -notcontains $w.ProcessName.ToLowerInvariant()) {
            Red ('Окно игры «' + $w.MainWindowTitle + '» у процесса ' + $w.ProcessName + ': игра запущена под чужим именем.')
        }
    }
}

function Read-Words {
    $new = $false
    foreach ($g in $script:Games) {
        if (-not (Log-Live $g)) { continue }
        $tail = Read-Log $g 2097152 $true
        if (-not $tail) { continue }
        $script:LogSeen = $true
        $words = @{}
        foreach ($m in [regex]::Matches($tail, '(?m)^\[(?:[^\]\r\n]*? )?(\d\d):(\d\d):(\d\d)[^\r\n]*?\[CHAT\] (?:\S )?SoloCraft-proverka: ([A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4})\b')) {
            $w = $m.Groups[4].Value
            if ($words.ContainsKey($w)) { continue }
            $at = (Get-Date).Date.AddHours([int]$m.Groups[1].Value).AddMinutes([int]$m.Groups[2].Value).AddSeconds([int]$m.Groups[3].Value)
            if ($at -gt (Get-Date).AddMinutes(5)) { $at = $at.AddDays(-1) }
            $words[$w] = $at
            if ($at -ge $Asked.AddSeconds(-2)) { $new = $true }
        }
        $g.Words = @($words.Keys | Sort-Object { $words[$_] } | Select-Object -Last 20 | ForEach-Object { $_ + '@' + (Ms $words[$_]) })
    }
    return $new
}
if ($script:Proof -and $script:Games.Count -gt 0) {
    for ($i = 0; $i -lt 24 -and -not $script:Heard; $i++) {
        $script:Heard = Read-Words
        if (-not $script:Heard) { Start-Sleep -Milliseconds 500 }
    }
    if ($script:Heard) {
        Start-Sleep -Milliseconds 900
        [void](Read-Words)
        Good 'Слово, которое сервер сказал в игру, найдено в её журнале.'
    }
    elseif (@($script:Games | Where-Object { $_.Words.Count -gt 0 }).Count -gt 0) { Note 'Слово сервера в журнале игры есть, его сверит сам сервер.' }
    elseif ($script:LogSeen) { Red 'Слова, которое сервер сказал в игру, нет в журнале запущенной игры. Похоже, на сервере другая игра или другой компьютер.' }
    else { Yel 'Журнал запущенной игры не нашёлся, слово сервера не проверено. Модератор посмотрит журнал сам.' }
}

Run-Section '2. Подлинность игры' 'Файл игры и её библиотеки сверяются с оригиналом Mojang по отпечатку.' {
    if ($script:Games.Count -eq 0) { Note 'Игра не запущена, сверять нечего.'; return }
    $manifest = Get-Json 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
    foreach ($g in $script:Games) {
        if ($g.Loader -in @('Forge', 'Lunar', 'Feather', 'Badlion', 'OptiFine')) {
            Yel ('Сборка ' + $g.Loader + ': её клиент пересобран, сверить его с оригиналом нельзя. Подлинность видна по модам и библиотекам.')
            continue
        }
        if (-not $manifest) { Yel 'Нет связи с Mojang, подлинность игры не сверена.'; continue }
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
        foreach ($j in $(if ($g.GameJar) { @($g.GameJar) } else { $g.Jars })) {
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
                        if ($k -match 'authlib') { Yel ('Библиотека входа authlib не оригинальная (' + (Split-Path $j -Leaf) + '): так делает TLauncher ради скинов. Спросите, какой лаунчер.') }
                        elseif (-not (In-Maven $j)) { Red ('Подменена библиотека игры: ' + (Split-Path $j -Leaf)); $badLib++ }
                    }
                    break
                }
            }
            if ($low -notmatch '\\(libraries|versions|instances|meta|natives)\\') { Yel ('В игру подключён jar из необычного места: ' + $j) }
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

Run-Section '3. Подключение к серверу' 'Игра должна быть подключена прямо к SoloCraft, а не через программу-посредника или второй компьютер.' {
    if ($script:Games.Count -eq 0) { Note 'Игра не запущена, смотреть нечего.'; return }
    $ips = @()
    try { $ips = @([System.Net.Dns]::GetHostAddresses($Server) | ForEach-Object { $_.IPAddressToString }) } catch { }
    if ($ips.Count -eq 0) { Yel ('Не удалось узнать адрес ' + $Server + '. Проверьте интернет.') } else { Note ('Адрес сервера: ' + ($ips -join ', ')) }
    $port = 0
    try {
        $srv = @(Resolve-DnsName -Type SRV ('_minecraft._tcp.' + $Server) -ErrorAction Stop | Where-Object { $_.Type -eq 'SRV' })
        if ($srv.Count -gt 0) { $port = [int]$srv[0].Port }
    } catch { }
    $net = @(Get-NetTCPConnection -State Established)
    if ($net.Count -eq 0) { Yel 'Windows не показала ни одного соединения, подключение игры не проверено.'; return }
    foreach ($g in $script:Games) {
        $remote = @($net | Where-Object { $_.OwningProcess -eq $g.Pid -and $_.RemotePort -ne 80 -and $_.RemotePort -ne 443 } | Sort-Object RemoteAddress, RemotePort -Unique)
        $remote = @($remote | Where-Object {
            $c = $_
            if ([string]$c.RemoteAddress -notmatch '^(127\.|::1$)') { return $true }
            if ($g.Ipc -and $c.RemotePort -eq $g.Ipc) { return $false }
            $end = @($net | Where-Object { $_.LocalPort -eq $c.RemotePort -and $_.RemotePort -eq $c.LocalPort })[0]
            return -not ($end -and $end.OwningProcess -eq $g.Pid)
        })
        if ($remote.Count -eq 0) { $g.Link = 'none'; Yel 'Игра сейчас не подключена ни к одному серверу. Зайдите на SoloCraft и запустите проверку снова.'; continue }
        $direct = @($remote | Where-Object { $ips -contains [string]$_.RemoteAddress }).Count -gt 0
        $g.Link = $(if ($direct) { 'direct' } elseif ($ips.Count) { 'other' } else { 'unknown' })
        foreach ($c in $remote) {
            $ip = [string]$c.RemoteAddress
            $who = ''
            if ($ip -match '^(127\.|::1$)') {
                $end = @($net | Where-Object { $_.LocalPort -eq $c.RemotePort -and $_.RemotePort -eq $c.LocalPort })[0]
                if ($end) { $who = ', программа ' + (Get-Process -Id $end.OwningProcess).ProcessName }
            }
            if ($ips -contains $ip) {
                if ($port -and $c.RemotePort -ne $port) { Yel ('Игра подключена к адресу хостинга, но на порт ' + $c.RemotePort + ', а у SoloCraft порт ' + $port + ': на этом адресе есть и чужие серверы.') }
                else { Good ('Игра подключена прямо к серверу (' + $ip + ').') }
            } elseif ($direct -and $ip -match '^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fe80:|fd|25\.|26\.|100\.)') {
                Yel ('Кроме сервера, игра держит связь с ' + $ip + $who + '. Так делают и некоторые моды. Спросите, что это.')
            } elseif ($ip -match '^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fe80:|fd)') {
                Red ('Игра подключена к ' + $ip + $who + ': это ваш компьютер или ваша домашняя сеть, а не сервер. Так работает чит-посредник или второй компьютер.')
            } elseif ($ip -match '^(25\.|26\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)') {
                Red ('Игра подключена к ' + $ip + ': это сеть Hamachi, Radmin VPN или Tailscale, а не сервер. Так подключаются через посредника или второй компьютер.')
            } elseif ($direct) { Note ('Есть ещё соединение с ' + $ip + ', порт ' + $c.RemotePort + '. Рядом с прямым подключением к серверу это обычно службы модов.') }
            else { Yel ('Игра подключена к ' + $ip + ', а это не адрес SoloCraft.') }
        }
    }
}

Run-Section '4. Чужой код внутри игры' 'Какие библиотеки (DLL) и какой код загружены в игру, есть ли у них файлы, не подключены ли агент или отладчик на ходу.' {
    if ($script:Games.Count -eq 0) { Note 'Игра не запущена, смотреть нечего.'; return }
    $okDll = '^(lwjgl.*|glfw.*|openal.*|jemalloc.*|jnidispatch.*|sqlite.*|discordhook.*|gameoverlayrenderer.*|(we-)?graphics-hook.*|rtsshooks.*|nvspcap.*|overwolf.*|obs-.*|medal.*)\.dll$'
    foreach ($g in $script:Games) {
        $proc = Get-Process -Id $g.Pid
        if (-not $proc) { continue }
        $own = ''; $javaHome = ''
        if ($proc.Path) { $own = Split-Path $proc.Path; $javaHome = Split-Path $own }
        $mods = @($proc.Modules)
        if ($mods.Count -eq 0) { Yel 'Список библиотек игры недоступен: запустите проверку от администратора.'; continue }
        $names = @($mods | ForEach-Object { [System.IO.Path]::GetFileName([string]$_.FileName).ToLowerInvariant() })
        if ($names -contains 'instrument.dll' -and -not $g.Agent) { Red 'К уже запущенной игре подключили Java-агента (в строке запуска и переменных среды его нет): так встраивают чит в работающую игру.' }
        if ($names -contains 'jdwp.dll') { Red 'К игре подключён отладчик: через него игру меняют на ходу.' }
        $odd = 0; $book = $null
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
            if ($null -eq $book) {
                Note 'Сверяю библиотеки игры с файлами внутри её модов.'
                $book = Dll-Book (@($g.Jars) + @($(if ($g.Dir) { Get-ChildItem -LiteralPath (Join-Path $g.Dir 'mods') -Filter *.jar -File -Recurse | Select-Object -ExpandProperty FullName })))
            }
            $from = $book[(Sha1 $path)]
            if ($from) { Note ('Библиотека ' + [System.IO.Path]::GetFileName($path) + ' из ' + $from + '.'); continue }
            $odd++
            $text = 'Чужая библиотека в игре: ' + $path + ' (подпись: ' + $sig + ')'
            if ((Verdict $path $true) -eq 2 -or ($sig -ne 'Valid' -and $path -match '\\(Temp|Downloads|Загрузки|AppData)\\')) { Red $text } else { Yel $text }
        }
        if ($odd -eq 0) { Good 'Чужих библиотек в игре нет.' }
        if ($proc.Path) { Look-Memory $g ([string]$proc.Path) }
    }
}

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
    if ($script:Proof) {
        foreach ($d in @($script:Games | ForEach-Object { $_.Dir } | Where-Object { $_ -and $modsIn.ContainsKey($_) } | Select-Object -Unique)) {
            foreach ($f in $modsIn[$d]) { $script:Mods.Add(@{ file = [string]$f.Name; sha1 = [string]$hashOf[$f.FullName]; ids = @(Mod-Ids $f.FullName) }) }
        }
    }
    foreach ($g in $script:Games) {
        if (-not $g.Start -or -not $g.Dir -or -not $modsIn.ContainsKey($g.Dir)) { continue }
        foreach ($f in $modsIn[$g.Dir]) {
            $put = $(if ($f.CreationTime -gt $f.LastWriteTime) { $f.CreationTime } else { $f.LastWriteTime })
            if ($put -gt $g.Start.AddSeconds(5)) { Yel ('Мод ' + $f.Name + ' появился в папке в ' + $put.ToString('HH:mm') + ', уже после запуска игры. Спросите, что лежало на его месте.') }
        }
    }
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
        foreach ($f in @(Get-ChildItem -LiteralPath $dir -File -Recurse -Depth 2)) {
            foreach ($s in @(Get-Item -LiteralPath $f.FullName -Stream *)) {
                if ($s.Stream -ne ':$DATA' -and $s.Stream -ne 'Zone.Identifier' -and $s.Length -gt 1024) { Red ('В файле ' + $f.Name + ' спрятан поток ' + $s.Stream + ' (' + $s.Length + ' байт)') }
            }
        }
    }
    foreach ($g in $script:Games) {
        if (-not $g.Dir -or $g.Loader -notin @('Fabric', 'Quilt')) { continue }
        if ($g.Loader -eq 'Quilt') { Note 'Quilt пишет список модов в журнал таблицей: сверьте её с папкой глазами.'; continue }
        $log = Join-Path $g.Dir 'logs\latest.log'
        Write-Host ''
        Note ('Журнал запуска игры: ' + $log)
        $text = Start-Log $g
        if (-not $text) { Yel 'Журнал запущенной игры (logs\latest.log) не читается: проверить, все ли загруженные моды на месте, нельзя.'; continue }
        if ($g.Start -and (Get-Item -LiteralPath $log).LastWriteTime -lt $g.Start.AddMinutes(-2)) { Yel 'Журнал игры не обновлялся с её запуска: его могли подменить. Спросите, что с ним делали.' }
        if ($text -notmatch '(?ms)Loading \d+ mods:\r?\n(.*?)(?:\r?\n(?![\t ]))') { Yel 'В журнале игры нет списка загруженных модов.'; continue }
        $rows = [regex]::Matches($Matches[1], '(?m)^\t- ([a-z0-9_\-]+) (\S+)')
        $loaded = @($rows | ForEach-Object { $_.Groups[1].Value })
        $have = @($idsIn[$g.Dir])
        $mods = @($loaded | Where-Object { $_ -notin @('java', 'minecraft', 'fabricloader', 'mixinextras', 'quilt_loader') })
        $gone = @($mods | Where-Object { $have -notcontains $_ })
        if ($gone.Count -eq 0 -and $mods.Count) { Good ('Все моды из журнала запуска лежат в папке игры: ' + $mods.Count + ' из ' + $mods.Count + '.') }
        $was = @{}
        foreach ($r in $rows) { $was[$r.Groups[1].Value] = $r.Groups[2].Value }
        foreach ($f in $modsIn[$g.Dir]) {
            $first = @(Mod-Ids $f.FullName)[0]
            $ver = Mod-Version $f.FullName
            if ($first -and $ver -and $ver -notmatch '\$\{' -and $was.ContainsKey($first) -and $was[$first] -ne $ver) { Yel ('Игра запустила мод «' + $first + '» версии ' + $was[$first] + ', а в папке лежит ' + $ver + '. Спросите, когда его меняли.') }
        }
        foreach ($id in $gone) {
            $t = 'Мод «' + $id + '» загружен при запуске игры, но его файла в папке mods уже нет: так прячут чит, который продолжает работать.'
            if ((Verdict $id $true) -eq 2) { Red $t } else { Yel $t }
        }
    }
}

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
    $sysmain = Get-Service -Name SysMain
    $setting = [int](Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management\PrefetchParameters').EnablePrefetcher
    $pfOn = $setting -gt 0 -and $sysmain -and [string]$sysmain.StartType -ne 'Disabled'
    if (-not $pfOn) { Yel 'Prefetch выключен (служба SysMain или настройка): Windows не записывает, что запускалось. Его отключают «для FPS», но и для обхода проверок. Спросите, когда и зачем.' }
    elseif ($pfAll.Count -lt 10) { Red 'Prefetch включён, но почти пуст: его чистили.' }
    foreach ($f in @($pfAll | Where-Object { $_.LastWriteTime -gt $Since })) {
        $n = $f.BaseName -replace '-[0-9A-F]{8}$', ''
        Say (Verdict $n) ('Запускалось ' + $f.LastWriteTime.ToString('dd.MM HH:mm') + ': ' + $n)
    }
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
            elseif (-not $alive -and $rest -match '\.exe$' -and $rest -notmatch '\\Temp\\\{[0-9A-Fa-f-]+\}\\|\\Package Cache\\') { Yel ('Запускалось ' + $when.ToString('dd.MM HH:mm') + ' и удалено: ' + $rest) }
        }
    }
    Note 'Читаю журнал файловой системы, это может занять до минуты...'
    $lines = @(& cmd /c 'fsutil usn readjournal C: csv | findstr /i /c:".exe" /c:".jar" /c:".dll" /c:".ahk" /c:".pf"')
    if ($lines.Count -eq 0) { Yel 'Журнал файловой системы пуст или не читается: его могли удалить. Спросите.' }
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
    $quiet = 0
    $bin = (New-Object -ComObject Shell.Application).Namespace(10)
    foreach ($item in @($bin.Items())) {
        $ext = [System.IO.Path]::GetExtension([string]$item.Path).ToLowerInvariant()
        if ($exts -notcontains $ext) { continue }
        $text = 'В корзине (' + [string]$item.ExtendedProperty('System.Recycle.DateDeleted') + '): ' + $item.Name + $ext
        $v = Verdict $item.Name
        if ($v -gt 0) { Say $v $text } else { Here $text; $quiet++ }
    }
    $down = ''
    try { $down = (New-Object -ComObject Shell.Application).Namespace('shell:Downloads').Self.Path } catch { }
    if (-not $down) { $down = Join-Path $env:USERPROFILE 'Downloads' }
    foreach ($f in @(Get-ChildItem -LiteralPath $down -File | Where-Object { $_.LastWriteTime -gt $Since -and $exts -contains $_.Extension.ToLowerInvariant() })) {
        $text = 'Скачано ' + $f.LastWriteTime.ToString('dd.MM HH:mm') + ': ' + $f.Name
        $v = Verdict $f.Name
        if ($v -gt 0) { Say $v $text } else { Here $text; $quiet++ }
    }
    if ($quiet) { Keep ('  Без подозрительных слов в названии: ' + $quiet + '. Их видно только на экране у игрока.') }
}

Run-Section '8. Кликеры, макросы и обход проверки' 'Программы, которые жмут за вас, и признаки подготовки к проверке.' {
    $found = 0
    foreach ($n in @(Get-Process | Select-Object -ExpandProperty ProcessName -Unique)) {
        $l = $n.ToLowerInvariant()
        if ($l -match 'autoclick|clicker|tinytask|macrorecorder|pulover') { Red ('Запущен кликер или запись макросов: ' + $n); $found++ }
        elseif ($l -match '^autohotkey') { Yel ('Запущен AutoHotkey: покажите, какой скрипт (' + $n + ').'); $found++ }
        elseif ($l -match '^bloody\d*$|lghub|razer|synapse|steelseries|icue|xmouse' -and $l -notmatch 'updat') { Yel ('Программа мыши: ' + $n + '. Откройте её и покажите макросы на кнопках.'); $found++ }
        elseif ($l -match '^sbiesvc$|sandboxie') { Yel ('Запущена «песочница» Sandboxie: ' + $n); $found++ }
    }
    foreach ($p in @(Get-Process | Where-Object { $_.Path -match '\\(Temp|Downloads|Загрузки|Desktop|Рабочий стол)\\' } | Sort-Object Path -Unique)) {
        if ([string](Get-AuthenticodeSignature -FilePath $p.Path).Status -eq 'Valid') { continue }
        if ((Split-Path $p.Path -Leaf) -match $Launchers) { Note ('Лаунчер без подписи, у него так и бывает: ' + $p.Path) }
        else { Yel ('Запущена программа без подписи: ' + $p.Path + '. Спросите, что это.'); $found++ }
    }
    $model = [string](Get-CimInstance Win32_ComputerSystem).Model
    if ($model -match 'virtual|vmware|virtualbox|kvm|qemu|hyper-v') { Yel ('Проверка запущена в виртуальной машине: ' + $model); $found++ }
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
if ($script:Proof) {
    $games = @($script:Games | ForEach-Object { @{ user = [string]$_.User; ver = [string]$_.Ver; loader = [string]$_.Loader; link = [string]$_.Link; words = @($_.Words); start = $(if ($_.Start) { Ms $_.Start } else { 0 }) } })
    $found = @($script:Found | ForEach-Object { @{ level = [string]$_.Level; text = [string](Hide (($_.Section.Split(' ')[0] + ' ' + $_.Text).Trim())) } })
    $print = Own-Print ([string]$script:Proof.nonce)
    $sent = $null
    for ($i = 0; $i -lt 3 -and -not ($sent -and $sent.ok); $i++) {
        $all = @{ log = $script:LogSeen; procs = $script:Procs; self = $print; now = (Ms (Get-Date)); begin = (Ms $Started); admin = $IsAdmin; games = $games; mods = @($script:Mods.ToArray()); found = $found; lines = @($script:Lines.ToArray()) } | ConvertTo-Json -Depth 6 -Compress
        $sent = Post-Json '/check/report' (Seal $all) $code
    }
    if ($sent -and $sent.ok) { Write-Host ('  Отчёт у администрации, его номер ' + $sent.number + '. Назовите номер модератору.') -ForegroundColor Green }
    else { Write-Host ('  Отчёт сам не ушёл' + $(if ($sent) { ': ' + $sent.why } else { ', сервер не ответил.' }) + ' Покажите это окно модератору целиком.') -ForegroundColor Yellow }
}
Write-Host '  Ничего не удалено и не изменено. Не закрывайте окно, пока модератор не скажет.' -ForegroundColor Gray
Write-Host ''
