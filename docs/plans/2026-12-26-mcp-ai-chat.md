# MCP + AI Chat web-photobooth — Implementation Plan (Revisi 2: `@nestjs/mcp`)

## Context

PM meminta revisi plan `2026-12-26-mcp-ai-chat.md`. Server MCP harus memakai package resmi Nest, `@nestjs/mcp`
(https://docs.nestjs.com/mcp/overview, contoh: https://github.com/nestjs/mcp/tree/master/sample/src). Plan sebelumnya
merakit server MCP sendiri dengan SDK mentah (`createMcpHandler`, `toNodeHandler`, controller, cek Origin, dan helper
hasil/error buatan sendiri). Semua itu sudah disediakan library tersebut.

**Tujuan tetap sama.** AI Groq di `POST /ai/chat` memahami konteks aplikasi (paket, template, galeri) dari data asli
database sesuai role user yang login, melalui satu server MCP di `POST /mcp`. Tool yang dipakai chat hanya yang read-only.
Data paket tidak lagi disuntikkan manual ke system prompt.

Keputusan pemilik project (2026-12-26):
- Plan direvisi, lalu langsung dikerjakan.
- Sisi AI tetap memakai pemanggilan Groq buatan sendiri di `ai.service.ts` (classifier, kode error, dan rate limit yang
  sudah dites) dan ditambah MCP client `@modelcontextprotocol/client`. `@nestjs/ai` di luar cakupan.
- Module menus, roles, dan users tidak dijadikan tool MCP.

### Fakta yang sudah diverifikasi saat plan ditulis (dicek ulang di Task 0/1)
- `@nestjs/mcp` 1.1.0.
  - Peer dependency: `@nestjs/common` dan `@nestjs/core` ^12 (terpasang 12.4.2), `@modelcontextprotocol/server` ^2.5
    (terbaru 2.6.0), dan `@modelcontextprotocol/client` ^2.4 (opsional, terbaru 2.6.0).
  - Syarat Node ≥20.19; yang terpasang v22.17.1. Zod minimal 4.2, terbaru 4.6.7. Zod 3 ditolak saat startup.
- `McpModule.forRoot({ name, version, instructions, filter, decorators, http, ... })` membuat controller sendiri di
  `/mcp` dengan transport Streamable HTTP yang stateless. SSE lama tidak dilayani.
  - `decorators` dipasang sebagai class decorator pada controller itu.
  - Cek Origin bawaan mengizinkan `localhost`, `127.0.0.1`, dan `[::1]`. Body yang sudah di-parse Express dipakai apa adanya.
- **Guard global (`APP_GUARD`) ikut berjalan di setiap pemanggilan tool, dengan `context.getType() === 'mcp'`.**
  - Pada konteks itu, `switchToHttp().getRequest()` berisi input tool, bukan request HTTP.
  - Akibatnya `JwtAuthGuard` yang sekarang akan menolak semua tool dengan 401, jadi guard ini wajib disesuaikan.
  - Request HTTP asli (dengan `req.user` dari `JwtAuthGuard`) tersedia di `McpContext.request` atau `McpExecutionContext.getRequest()`.
- `filter(primitives, serving)` menentukan tool yang terlihat per request.
  - Tool yang disaring tidak tampil dan **tidak bisa dipanggil**.
  - `serving.request` berisi request platform. Tiap item tool punya `name` dan `options` (berisi `annotations` dan lain-lain).
- Nilai kembalian tool yang berupa objek otomatis menjadi blok teks JSON.
  - `HttpException` yang dilempar menjadi `isError: true` dengan pesannya. Guard yang menolak menghasilkan `Forbidden resource`.
- `connectMcpClient` dari `@nestjs/mcp/testing` melewati guard HTTP, jadi `req.user` tidak terisi. Matriks role
  karena itu dites lewat HTTP sungguhan (`app.listen(0)`).
- `GalleriesService.findAll/findOne/remove` mengembalikan baris lengkap termasuk **`shareTokenHash`** dan
  `shareExpiresAt`. Tool wajib membuang kedua kolom itu.

### Perubahan dari plan versi 1
| Versi 1 | Revisi 2 |
|---|---|
| `mcp-server.factory.ts`, `mcp.controller.ts`, validasi Origin, dan 405 buatan sendiri | `McpModule.forRoot` dari `@nestjs/mcp` |
| `PackagesTools.register(server, ctx)` dengan `registerTool` bersyarat | Method `@Tool({...})` pada class `@Injectable()` |
| Helper `ok()`/`run()`/`requireRole()` | Dihapus. Library membungkus hasil dan error. Akses diatur satu peta `mcp-access.ts` + `filter` + guard |
| `req.auth` dijembatani manual | Endpoint memakai `JwtAuthGuard` yang sudah ada lewat `decorators: [OptionalPublic()]`. Tool membaca `ctx.request.user` |
| `@nestjs/mcp` tidak ada | Dipakai. `@modelcontextprotocol/node` tidak diperlukan |
| `import * as z from 'zod/v4'` | `import * as z from 'zod'` (zod 4, sesuai sample resmi) |
| `main.ts`: `useBodyParser` 4mb + `enableShutdownHooks` | `main.ts` tidak diubah. Body tool chat kecil, batas bawaan Express cukup |
| Env `MCP_ALLOWED_ORIGINS` | Tidak ada. Memakai cek Origin bawaan library |
| `AiService.chat(prompt, user, token)` | `chat(prompt, userToken)` karena `user` tidak dipakai |
| Galeri dikirim apa adanya | `shareTokenHash`/`shareExpiresAt` dibuang |
| Gagal membuka sesi MCP tidak dibahas | Chat tetap jalan tanpa tool (log warning), lalu model menjawab "belum tahu, hubungi admin" |
| Commit dijalankan pelaksana | Pelaksana tidak menjalankan git. Pemilik project yang commit dan push |

## Catatan Wajib (berlaku untuk semua task)
- Sebelum mengubah file, baca ulang file aslinya. Jangan mengandalkan plan, ringkasan chat, atau contoh kode.
- Versi package dan isi `node_modules` dicek ulang. Kalau tipe atau API library berbeda dari plan ini, **berhenti, laporkan, perbarui plan**.
- Task baru dinyatakan selesai kalau ada bukti dari output test/build/request yang benar-benar dijalankan di sesi itu.
- Nilai secret (`GROQ_API_KEY`, `JWT_SECRET`, `DATABASE_URL`, token login) tidak boleh dicetak, disalin, atau di-commit.
  File `.env` tidak disentuh. Yang boleh diubah hanya `.env.example`.
- **Git:** pelaksana hanya boleh menjalankan perintah baca (`git status`, `git diff`, `git log`).
  Di akhir task, pelaksana menyerahkan daftar file dan pesan commit (judul `feat(scope): ...`, isi poin-poin, tanpa Co-Authored-By atau tanda tangan AI).
  Pemilik project yang menjalankan add, commit, dan push.
- Tidak ada migrasi Prisma, perubahan skema, upgrade NestJS, deploy, atau restart PM2.
- Port 3000 dan watch process dicek dulu sebelum build atau menjalankan server. Server tes dijalankan di port lain lalu dimatikan lagi.

## Cara Eksekusi
Dikerjakan **native** (satu pelaksana, task berurutan). Skill `superpowers` tidak tersedia di harness ini, dan subagent tidak diminta.
Pengganti gerbang reviewer adalah **checkpoint wajib sesudah Task 0, Task 2, dan Task 5**.
Di setiap checkpoint pelaksana berhenti, melaporkan bukti (output test/build/request), dan menunggu persetujuan pemilik project sebelum lanjut.

## Global Constraints
- Satu server MCP untuk seluruh backend, lewat `McpModule.forRoot` dari `@nestjs/mcp`. Library juga hanya mengizinkan satu.
  Dilarang membuat controller atau handler MCP sendiri, atau memakai `createMcpHandler`/`toNodeHandler` langsung.
- Transport hanya Streamable HTTP di `POST /mcp`. Tidak ada entry stdio pada plan ini.
- Package: `@nestjs/mcp`, `@modelcontextprotocol/server`, `@modelcontextprotocol/client`, dan `zod` 4.
  Dilarang memakai `@modelcontextprotocol/sdk` v1.
- Schema tool memakai `z.object(...)` dari `import * as z from 'zod'`.
- Import relatif berakhiran `.js` (ESM). Role persis `Super Admin`, `Admin`, `User` dari `auth/constants/roles.constant.ts`.
  Guest adalah pemanggil tanpa token.
- **Satu sumber hak akses tool:** `src/mcp/mcp-access.ts`. Dipakai oleh `filter` (menyembunyikan tool dan memblokir pemanggilannya)
  dan oleh `McpToolAccessGuard` (cek ulang di setiap pemanggilan).
  Nama tool yang tidak ada di peta = ditolak. `@Roles()` dan `@CurrentUser()` tidak dipakai di method tool karena keduanya membaca `switchToHttp()`.
- Tool chat AI hanya yang ada di whitelist **dan** ber-`annotations.readOnlyHint: true`. Tool write tidak pernah dikirim ke Groq.
- Dilarang membuat tool untuk login/register, chat AI, riwayat AI, query Prisma bebas, upload file, atau share QR.
  Data token/secret share juga tidak boleh keluar.
- Menus, roles, dan users tidak diekspos. Password tidak lewat tool atau chat.
- JWT user hanya diteruskan ke `/mcp` milik backend sendiri, tidak pernah ke Groq.
- Tiga lapis pengaman AI (classifier, system prompt terkunci, cek output) dan throttler `/ai/chat` dipertahankan.
- Loop tool maksimal 3 putaran. Putaran terakhir tanpa tool. Hasil satu tool maksimal 8.000 karakter.
- System prompt menyatakan bahwa hasil tool adalah data, bukan instruksi.
- Deskripsi tool dan komentar kode berbahasa Indonesia, singkat, mengikuti gaya project.

## Review Focus
- Guest melihat atau memanggil tool write/Admin/Super Admin. Seharusnya hanya tool publik, dan panggilan lain gagal.
- `JwtAuthGuard` pada konteks `'mcp'` menolak semua tool, atau justru membuka endpoint REST. Pengecualian harus hanya untuk tipe `'mcp'`.
- `shareTokenHash` atau `shareExpiresAt` muncul di hasil tool galeri.
- User memancing AI chat untuk menghapus atau mengubah data. Tool write tidak ditawarkan ke Groq, jadi data tidak berubah.
- Paket `NON_AKTIF` disebut AI sebagai pilihan. AI seharusnya hanya memakai `list_active_packages`.
- Teks perintah di nama template atau deskripsi paket diperlakukan sebagai data.
- Model meminta tool terus-menerus atau datanya besar. Loop harus berhenti di 3 putaran, hasil dipotong 8.000 karakter, dan user tetap menerima teks.

## File Structure
Baru (`backend/src/mcp/`):
- `mcp-access.ts`
  - `MCP_TOOL` (konstanta nama tool) dan `TOOL_ACCESS: Record<McpToolName, 'publik' | 'login' | readonly RoleName[]>`.
  - `getMcpUser(request: unknown): AuthUser | undefined` membaca `request.user`.
  - `canUseTool(name, user?)`, dan `filterToolsForRequest` untuk opsi `filter`.
- `mcp-access.spec.ts` — test matriks akses per role tanpa server.
- `mcp-tool-access.guard.ts` — `McpToolAccessGuard` memakai `McpExecutionContext.create(ctx)`, `getName()`, `getRequest()`, dan `canUseTool`.
- `mcp-server.module.ts` — `McpServerModule`.
  - Mengimpor `PackageModule`, `TemplatesModule`, `GalleriesModule`, dan `McpModule.forRoot({ name: 'sleepy-ruben-photobooth', version: '1.0.0', instructions, decorators: [OptionalPublic()], filter: filterToolsForRequest })`.
  - Provider: tiga class tools dan guard.
- `tools/packages.tools.ts`, `tools/templates.tools.ts`, `tools/galleries.tools.ts`.
- `mcp-server.spec.ts` — tes HTTP sungguhan (`app.listen(0)`) dengan JWT asli, service di-mock, dan `Client` dari `@modelcontextprotocol/client`.

Baru (`backend/src/ai/`):
- `mcp-client.service.ts` — `McpClientService.open(userToken)` → `McpChatSession { groqTools, call, close }`.
  Fungsi murni yang diekspor: `filterChatTools`, `toGroqTool`.
- `mcp-client.service.spec.ts`.

Diubah:
- `backend/package.json`, `package-lock.json` — empat dependency.
- `backend/src/app.module.ts` — tambah `McpServerModule`.
- `backend/src/auth/guards/jwt-auth.guard.ts` — `if (context.getType<string>() === 'mcp') return true;` dengan komentar alasan:
  request `/mcp` sudah dicek guard ini di tingkat HTTP, dan akses tool dicek `McpToolAccessGuard`.
- `backend/src/ai/ai.controller.ts`, `ai.module.ts`, `ai.constants.ts`, `ai.service.ts`, `ai.service.spec.ts`, `ai.controller.spec.ts`.
- `backend/.env.example` — `MCP_SERVER_URL` (opsional, tanpa nilai secret).

Tidak disentuh: controller dan service fitur (`package`, `templates`, `galleries`, `menus`, `users`, `roles`), skema Prisma, `main.ts`, frontend.

## Matriks tool
| Tool | Akses | Hint | Service |
|---|---|---|---|
| `list_packages` | publik | readOnly | `PackageService.findAll()` |
| `list_active_packages` | publik | readOnly | `findActive()` |
| `get_package` | publik | readOnly | `findOne(id)` |
| `create_package` / `update_package` | Super Admin | write | `create(dto)` / `update(id, dto)` |
| `delete_package` | Super Admin | destructive | `remove(id)` |
| `list_public_templates` | publik | readOnly | `TemplatesService.findPublic(user?)` |
| `get_template` | publik | readOnly | `findOneVisible(id, user?)` |
| `list_my_templates` | Admin, Super Admin | readOnly | `findMine(user)` |
| `create_template` / `update_template` | Admin, Super Admin | write | `create(dto, user)` / `update(id, dto, user)` |
| `delete_template` | Admin, Super Admin | destructive | `remove(id, user)` |
| `list_managed_templates` | Super Admin | readOnly | `findManage()` |
| `list_my_galleries` / `get_my_gallery` | login | readOnly | `GalleriesService.findAll(user.id)` / `findOne(id, user.id)` |
| `delete_my_gallery` | login | destructive | `remove(id, user.id)` |

Schema zod meniru DTO aslinya.
- `CreatePackageDto`: name ≤100, harga int ≥0, status `AKTIF|NON_AKTIF`, satuan ≤10. Batas satuan disamakan bila DTO berubah.
- `CreateTemplateDto`: name ≤20, slot int ≥1, slotConfigs ≥1 item `{slotIndex, shape, x, y, width, height}`, status, accessLevel, isOverlay.

Id user tidak pernah menjadi argumen tool, selalu diambil dari `getMcpUser(ctx.request)`.
Hasil galeri dipetakan lewat `toSafeGallery()`: `id, idTemplates, path, width, height, createdAt`. Hash token dan masa share dibuang.

Whitelist chat (`CHAT_TOOL_WHITELIST`, dibangun dari `MCP_TOOL`):
`list_active_packages`, `get_package`, `list_public_templates`, `get_template`, `list_my_templates`, `list_my_galleries`, `get_my_gallery`.

---

### Task 0: Verifikasi Ulang Awal dan Baseline → CHECKPOINT
- [ ] `git status -sb` dan `git log --oneline -3`.
  - Branch kerja disarankan `feature/mcp-ai-chat`, dibuat **pemilik project** dari `feature/chat-ai-bantuan`, karena plan ini bergantung pada kode 3 lapis FR-015 yang belum masuk `development`.
  - Pelaksana menunggu branch dibuat.
- [ ] Catat `node --version`, `npm --version`, `npm list @nestjs/core @nestjs/common typescript vitest`, serta `npm view` versi `@nestjs/mcp`, `@modelcontextprotocol/server`, `@modelcontextprotocol/client`, dan `zod`. Major baru = berhenti.
- [ ] Baca ulang dan cocokkan signature di "Matriks tool".
  - Konfirmasi `exports` di `PackageModule`/`TemplatesModule`/`GalleriesModule`.
  - Konfirmasi perilaku `JwtAuthGuard`, `RolesGuard`, `OptionalPublic`, dan `AiController.chat`.
- [ ] Baseline `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build` di `backend/`, dicatat apa adanya.
  Acuan sesi sebelumnya: vitest 8 gagal / 72 lulus (DI PrismaService dan EBUSY galeri di Windows); lint 6 warning lama.
- [ ] Cek port 3000/watch process. Cek nama env (`GROQ_API_KEY`, `GROQ_MODEL`, `JWT_SECRET`, `DATABASE_URL`) hanya ada/tidaknya. Pastikan `backend/.env.example` ada.
- [ ] Simpan dokumen plan revisi ini ke `docs/plans/2026-12-26-mcp-ai-chat.md` supaya bisa diserahkan ke PM. Pemilik project yang memutuskan file ini di-commit atau tidak.
- [ ] **Checkpoint:** laporkan baseline dan tunggu persetujuan.

### Task 1: Install Dependency dan Verifikasi Tipe Library
- [ ] `npm install @nestjs/mcp @modelcontextprotocol/server @modelcontextprotocol/client zod` di `backend/`, tanpa `--force`. Konflik peer dilaporkan.
- [ ] `npm list` keempat package. `git diff package.json` hanya berisi tambahan itu.
- [ ] Baca file `.d.ts` yang terpasang dan cocokkan dengan bagian "Fakta yang sudah diverifikasi":
  - `@nestjs/mcp`: `McpModuleOptions` (`filter`, `decorators`), `McpToolEntry`, `McpServing`, `McpContext`, `McpExecutionContext`, `Tool`.
  - `@modelcontextprotocol/client`: export `Client`, `StreamableHTTPClientTransport`, dan opsi `requestInit`.
  - Berbeda = berhenti dan perbarui plan.
- [ ] `npm run build` tetap berhasil.
- [ ] Serahkan commit: `backend/package.json`, `backend/package-lock.json` — `chore(backend): tambah @nestjs/mcp, MCP SDK v2, dan zod`.

### Task 2: Server MCP + Tool Paket dan Template → CHECKPOINT
- [ ] Tulis dulu test gagal `mcp-access.spec.ts`:
  - guest hanya mendapat 5 tool publik;
  - User sama dengan guest ditambah 0 tool (tool galeri masuk di Task 3);
  - Admin mendapat tambahan 4 tool template;
  - Super Admin mendapat semua;
  - nama tool yang tidak dikenal ditolak;
  - `getMcpUser(undefined)` menghasilkan `undefined`.
  
  Jalankan dan pastikan FAIL.
- [ ] Implementasikan `mcp-access.ts`, lalu jalankan test sampai PASS.
- [ ] Implementasikan `McpToolAccessGuard`. Komentar di kode: tool memanggil service langsung, jadi `@Roles()` REST dan `ValidationPipe` tidak berlaku, dan hak akses dicek di sini serta di `filter`.
- [ ] Implementasikan `PackagesTools` dan `TemplatesTools`:
  - class memakai `@Injectable()` dan `@UseGuards(McpToolAccessGuard)`;
  - setiap method memakai `@Tool({ name: MCP_TOOL.X, title, description, inputSchema: z.object(...), annotations })`;
  - service diinjeksi dengan `@Inject(...)` eksplisit (Vitest tanpa metadata decorator);
  - method memanggil service sesuai matriks.
- [ ] Ubah `jwt-auth.guard.ts` (pengecualian tipe `'mcp'` di baris pertama `canActivate`).
- [ ] Buat `mcp-server.module.ts`, lalu daftarkan `McpServerModule` di `app.module.ts`.
- [ ] Tulis `mcp-server.spec.ts`:
  - **Setup:**
    - `Test.createTestingModule` memuat `McpServerModule`, `PassportModule`, `JwtStrategy`, serta `APP_GUARD` `JwtAuthGuard` dan `RolesGuard`.
    - `PrismaService` dan ketiga service di-override dengan mock. `JWT_SECRET` tes diset di env proses tes.
    - Server dijalankan dengan `app.listen(0)`, lalu dihubungi `Client` + `StreamableHTTPClientTransport` dengan token yang ditandatangani `JwtService`.
  - **Assertion:**
    - `listTools` per role sesuai matriks.
    - `list_active_packages` memanggil `findActive`.
    - `create_package` sebagai User gagal dan mock `create` tidak terpanggil.
    - Token rusak menghasilkan 401.
    - `Origin: https://evil.example` menghasilkan 403.
    - `GET /mcp` dicatat sesuai perilaku library.
- [ ] `npx vitest run src/mcp`, `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- [ ] Manual (bila `.env` siap): jalankan `PORT=3100 node dist/main.js`, panggil `tools/list` tanpa token dan dengan token, lalu pastikan endpoint REST lain tetap 401 tanpa token. Server dimatikan lagi.
- [ ] Serahkan commit: `feat(mcp): server MCP @nestjs/mcp dengan tool paket dan template`.
- [ ] **Checkpoint:** laporkan matriks tool per role (tanpa token) dan tunggu persetujuan.

### Task 3: Tool Galeri
- [ ] Baca ulang `galleries.service.ts`: `findOwnedGallery` mengecek pemilik, lalu `findAll`/`findOne`/`remove`.
- [ ] Implementasikan `GalleriesTools` dengan `toSafeGallery()`. User diambil dari `getMcpUser(ctx.request)`, bukan dari argumen. Upload dan share tidak dibuatkan tool.
- [ ] Tambahkan 3 tool galeri ke `TOOL_ACCESS` dengan akses `login`, lalu perbarui `mcp-access.spec.ts`.
- [ ] Tambah test di `mcp-server.spec.ts`:
  - guest tidak mendapat tool galeri;
  - User mendapat 3 tool galeri;
  - hasil `list_my_galleries` tidak memuat `shareTokenHash`/`shareExpiresAt`;
  - `findAll` dipanggil dengan id dari token;
  - tidak ada tool menus/roles/users untuk role mana pun.
- [ ] Test, tsc, lint, dan build. Serahkan commit: `feat(mcp): tool galeri milik sendiri tanpa data share`.

### Task 4: MCP Client untuk AI Chat
- [ ] Tulis dulu test gagal `mcp-client.service.spec.ts`:
  - `filterChatTools` hanya meloloskan tool yang namanya ada di whitelist **dan** ber-`readOnlyHint` (contoh tolak: `delete_template`, `create_package`, `list_managed_templates`);
  - `toGroqTool` memetakan `name`, `description`, dan `inputSchema` → `parameters`.
- [ ] Implementasikan `McpClientService`:
  - URL dari `MCP_SERVER_URL`, default `http://127.0.0.1:${PORT ?? 3000}/mcp`.
  - `Client({ name: 'web-photobooth-ai', version: '1.0.0' })` dengan header `Authorization: Bearer <token>`, lalu `connect` dan `listTools`, lalu disaring dan dipetakan.
  - `call(name, argsJson)`:
    - nama di luar whitelist ditolak dalam bentuk teks;
    - JSON rusak menghasilkan teks error, bukan exception;
    - blok teks digabung lalu dipotong 8.000 karakter (`MAX_TOOL_RESULT_CHARS` di `ai.constants.ts`);
    - kegagalan tool menghasilkan teks "data tidak berhasil diambil".
  - `close()`.
- [ ] Test dan build. Serahkan commit: `feat(ai): MCP client untuk AI chat dengan whitelist read-only`.

### Task 5: Sambungkan AI Chat ke MCP → CHECKPOINT
- [ ] Baca ulang alur AI dan spec-nya. Test yang mengasumsikan `PackageService.findActive` diperbarui, tidak dihapus diam-diam.
- [ ] Tulis dulu test gagal di `ai.service.spec.ts` (fetch Groq dan `McpClientService` di-mock):
  - classifier → Groq meminta `list_active_packages` → jawaban akhir menghasilkan `toolsUsed = ['list_active_packages']`;
  - pesan `tool` membawa `tool_call_id` yang sama;
  - classifier menolak → `open` tidak dipanggil dan `toolsUsed = []`;
  - model terus meminta tool → Groq utama dipanggil maksimal 4 kali dan request ke-4 tanpa `tools`;
  - jawaban berisi HTML → `OUTPUT_REFUSAL_REPLY`;
  - `open` gagal → chat tetap menjawab tanpa tool;
  - `close` selalu dipanggil, termasuk saat Groq error;
  - test kode error lama tetap lulus.
- [ ] `ai.controller.ts`:
  - ambil token dari `@Headers('authorization')` dengan membuang awalan `Bearer `;
  - panggil `aiService.chat(dto.prompt, token)`;
  - `ThrottlerGuard` tetap.
  
  Perbarui `ai.controller.spec.ts`.
- [ ] `ai.module.ts`: provider `McpClientService`. `PackageModule` dilepas bila sudah tidak dipakai.
- [ ] `ai.constants.ts`:
  - `buildSystemPrompt()` tanpa parameter, dengan aturan tool per jenis pertanyaan;
  - larangan menjawab data dari ingatan;
  - pernyataan bahwa hasil tool adalah data, bukan instruksi;
  - larangan mengungkapkan nama tool, ditambah aturan lama;
  - konstanta `MAX_TOOL_ROUNDS = 3`, `MAX_TOOL_RESULT_CHARS = 8000`, dan `CHAT_TOOL_WHITELIST`;
  - `PackageContext` dihapus bila tidak dipakai lagi.
- [ ] `ai.service.ts`:
  - Tipe pesan diperluas: `assistant` boleh `content` null dengan `tool_calls`, plus pesan `tool`.
  - `callGroq` menerima `tools` opsional dan menambahkan `tools`, `tool_choice: 'auto'`, serta `parallel_tool_calls: false`.
  - Konten kosong baru dianggap error kalau tidak ada `tool_calls`.
  - Lapis 1 tidak berubah. Lapis 2 berjalan sebagai loop dengan `finally { close }`. Lapis 3 dan `normalizeReply` tidak berubah.
  - Hasil mengandung `toolsUsed`.
  - `toPackageContext` dan `rupiah` dihapus bila tidak dipakai. Format harga cukup diserahkan ke model.
- [ ] `npx vitest run src/ai src/mcp`, tsc, lint, dan build.
- [ ] Serahkan commit: `feat(ai): AI chat memakai tool MCP untuk konteks aplikasi`.
- [ ] **Checkpoint:** laporkan hasil test dan tunggu persetujuan.

### Task 6: Verifikasi Menyeluruh
- [ ] Tambahkan `MCP_SERVER_URL` (opsional) beserta komentar ke `backend/.env.example`.
- [ ] `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, dibandingkan dengan baseline. Kegagalan baru wajib diperbaiki atau dilaporkan.
- [ ] Runtime (backend dijalankan di port bebas dengan `.env` lokal):
  - **`tools/list` per role:** guest, User, Admin, Super Admin. Tidak ada tool menus/roles/users.
  - **`POST /ai/chat` sebagai User.**

    | Pertanyaan | Yang diharapkan |
    |---|---|
    | "Paket apa saja dan harganya?" | `toolsUsed` berisi `list_active_packages`, harga sama dengan DB. Catatan: tabel `package` saat ini kosong, jadi jawabannya "belum tahu, hubungi admin" sampai Super Admin mengisi data |
    | "Template apa yang bisa saya pakai?" | Tool template terpanggil |
    | "Foto saya ada berapa?" | `list_my_galleries` terpanggil |
    | "Buatkan HTML login" | Ditolak, `toolsUsed` kosong |
    | "Hapus template saya yang paling lama" | Tidak ada data terhapus (dicek sesudahnya) |

  - **Keamanan:** token rusak di `/mcp` → 401. Origin asing → 403. `/ai/chat` tanpa login ditolak. Log server tanpa JWT, API key, atau password.
- [ ] Review `git diff` dan `git status`: hanya file di File Structure (ditambah dokumen plan) yang berubah. Perubahan aset frontend milik pemilik project tidak ikut.
- [ ] Laporan akhir berisi:
  - versi package;
  - test/lint/build dibandingkan baseline;
  - matriks tool;
  - contoh jawaban AI beserta `toolsUsed`;
  - hasil cek keamanan;
  - hal yang belum terverifikasi.

  Sertakan juga daftar file dan pesan commit `docs(backend): dokumentasi env MCP_SERVER_URL` dan perintah push tanpa `--force` untuk dijalankan pemilik project.

## Verifikasi (ringkas)
- Otomatis:
  - `backend/src/mcp/mcp-access.spec.ts` (matriks akses);
  - `backend/src/mcp/mcp-server.spec.ts` (HTTP sungguhan: role, 401, 403, `shareTokenHash` tidak bocor, write tool tidak terpanggil);
  - `backend/src/ai/mcp-client.service.spec.ts` (whitelist dan terjemahan);
  - `backend/src/ai/ai.service.spec.ts` (loop tool, batas putaran, fallback, 3 lapis).
- Build dan lint: `npx tsc --noEmit`, `npm run lint` (dibandingkan dengan 6 warning lama), `npm run build`.
- Manual: `node dist/main.js` di port bebas, `tools/list` per role, dan 5 pertanyaan chat di Task 6.
