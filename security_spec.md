# Security Specification — SIMPRUMA

## 1. Data Invariants
1. **Default Deny & Verified Auth**: Seluruh koleksi tertutup kecuali pengguna telah login dan `request.auth.token.email_verified == true`.
2. **RBAC Berbasis Database (Anti-Spoofing)**: Kepala Tim (`isAdmin()`) adalah pengguna terverifikasi dengan email bootstrap `jamzjumz21@gmail.com` atau dokumen yang ada di `/admins/{uid}`. Anggota tim (`isAuthorizedMember()`) adalah pengguna terverifikasi dengan dokumen aktif di `/authorized_users/{uid}`.
3. **Isolasi PII**: `email`, `telepon`, dan `nip` anggota tim disimpan terpisah di `/team_members/{memberId}/private/contact` dan hanya dapat dibaca oleh `isAdmin()` atau pemilik (`linkedUid == request.auth.uid`). `access_requests` hanya dapat dibaca oleh pemilik atau `isAdmin()`.
4. **Master Data Protected**: Koleksi `urusan`, `klasifikasi_berkas`, `team_members`, dan `agency_settings` hanya dapat dibuat/diubah/dihapus oleh `isAdmin()`.
5. **Relational & Parent Gate**: Setiap `pekerjaan` wajib mereferensikan `urusanId` dan `picMemberId` yang valid (`exists()`). Subkoleksi `/pekerjaan/{pekerjaanId}/log_progres/{logId}` memverifikasi keberadaan dokumen induk dan hanya dapat dibuat oleh `isAdmin()` atau PIC (`parent.picUid == request.auth.uid`).
6. **Tiered Updates & Terminal Locking**: Anggota tim PIC hanya dapat memperbarui `status`, `progres`, `catatan`, `updatedAt` pada pekerjaan miliknya sendiri dan `status`, `itemSelesai`, `catatan`, `updatedAt` pada surat yang ditugaskan kepadanya. Status terminal (`arsip` pada `surat`, `selesai` pada `pekerjaan`) dikunci bagi non-admin.
7. **Strict Validation & Temporal Integrity**: Seluruh operasi `create` dan `update` divalidasi oleh fungsi `isValid[Entity]()`, membatasi panjang string, ukuran array (`<= 15`), memeriksa `request.time` pada `createdAt`/`updatedAt`, dan menolak *shadow fields*.

## 2. "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read**: Baca `/surat` tanpa `request.auth` -> `PERMISSION_DENIED`.
2. **Unverified Admin Email Spoof**: Token dengan `email: 'jamzjumz21@gmail.com'` tetapi `email_verified: false` mencoba menulis `/urusan` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin Role**: Pengguna biasa menulis `/admins/{uid}` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Membuat dokumen `/urusan` dengan field tambahan `isSuperAdmin: true` -> `PERMISSION_DENIED`.
5. **PII Cross-Read**: Anggota tim biasa membaca `/team_members/m1/private/contact` milik anggota lain -> `PERMISSION_DENIED`.
6. **Unauthorized Access Request Enumeration**: Anggota tim biasa menjalankan `list` pada `/access_requests` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Membuat `/surat` dengan ID sepanjang 300 karakter atau mengandung spasi/`$` -> `PERMISSION_DENIED`.
8. **Array Overflow DoS**: Membuat `/klasifikasi_berkas` dengan `items` berisi 20 string -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Membuat `/pekerjaan` dengan `createdAt` masa depan/palsu bukan `request.time` -> `PERMISSION_DENIED`.
10. **Orphaned Job Record**: Membuat `/pekerjaan` dengan `picMemberId: 'tidak_ada'` -> `PERMISSION_DENIED`.
11. **PIC Privilege Escalation**: Anggota tim PIC mengubah `picUid` atau `judul` pada `/pekerjaan` -> `PERMISSION_DENIED`.
12. **Terminal State Tampering**: Anggota tim PIC mengubah `/pekerjaan` yang sudah berstatus `selesai` -> `PERMISSION_DENIED`.
