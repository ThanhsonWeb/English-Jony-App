# Course kit: làm một khoá hội thoại (A1 v6 + A2 v4)

Công cụ để viết cả khoá từ một file "spec" ngắn, rồi sinh `draft.json` và glossary. Mỗi khoá có 4 bài, mỗi bài có bản A1 và A2.
Luật nội dung chi tiết nằm ở `../../AGENTS.md` và `../../../docs/` — file này chỉ là checklist chạy từng bước.

## Làm một khoá: checklist

0. **Đọc `docs/character-bible.md`.** Ben và Emma là hai người bạn thân sống ở Mỹ (Emma từ Đà Nẵng, Ben từ Chicago), không phải học sinh. Xưng hô giữa hai người là **mình - cậu** (bài đầu tiên mới quen: mình - bạn), **không dùng "tôi"**, không dùng "anh/em/chị" giữa hai người.
1. **Bản đồ từ vựng:** ~40 từ/cụm cốt lõi của chủ đề, chia theo bài, mỗi từ đúng một bài, không trùng. A1 8 từ mỗi bài. A2 đúng 10 từ mỗi bài (ít nhất 3 cụm). Sơn duyệt bản đồ trước khi viết.
2. **Config khoá:** `scripts/config/dialogues/<course>-v6.mjs` và `<course>-a2-v4.mjs`, đăng ký trong `scripts/config/index.mjs`. Staff dùng `voiceIds` riêng của khoá, không cần sửa script audio.
3. **Viết spec:** một file chung trong `specs/<course>/` (ví dụ `_arr.mjs`: base ảnh, tên khoá) + `a1-*.mjs`, `a2-*.mjs`. Xem `specs/arriving-in-chicago/` làm mẫu.
4. **Sinh draft và kiểm tra:**
   `node scripts/course-kit/compile-lesson.mjs specs/<course>/a1-x.mjs`
   `node scripts/validate-dialogue.mjs generated/dialogues/<courseId>/<lesson>/draft.json --require-localization`
5. **Glossary:** `npm run glossary:prepare -- <courseId> <lesson>`, thêm từ mới vào `glossary-data-<course>.mjs` (nghĩa theo ngữ cảnh, soạn tay), rồi
   `node scripts/course-kit/build-glossary.mjs <courseId>...` và `npm run glossary:check -- <courseId> <lesson>`.
   Script **bỏ qua** bài đã có glossary published (đã duyệt). Đặt `FORCE=1` chỉ khi Sơn cho phép viết lại.
6. **Kiểm tra tổng:** `npm run dialogue:check -- <courseId> <lesson>`.
7. **Ảnh:** `npm run dialogue:thumbnails:prepare -- <courseId-v6>`. Ảnh do ChatGPT làm, Claude không tạo ảnh. Thumbnail phải nằm dưới thư mục chứa `courseId` của A1 (A2 dùng chung).
8. **Audio (tốn credit ElevenLabs, hỏi Sơn trước):** `node --env-file=.env.local scripts/generate-dialogue-audio.mjs <draft.json> --dry-run` rồi chạy thật. Sơn nghe thử vài câu của từng nhân vật phụ trước khi chạy cả loạt.
9. **Đưa lên app:** A2 dùng `npm run dialogue:build -- <courseId> <lesson>`. A1 bị chốt chặn (`assertNoRegisteredA1Overwrite`), nên phải đưa lên bằng tay: chép draft vào `_data/dialogues/<course>/`, publish glossary, tạo `_data/courses/<course>.js` và `media.js`, rồi thêm vào `_data/lessonData.js` (import **và** dòng `[xCourse.id]: withDialogueLocalization(xCourse)`), `DialogueCatalogueClient.js` (`courseImages`, `combinedCourses`), và chạy `npm --prefix ../server run dialogue:catalogue`.
10. **Soát:** mở từng trang bài trên trình duyệt (không chỉ kiểm tra HTTP 200), nghe audio, thử trên điện thoại và chế độ tối.

## Luật validator hay vấp (đã gặp)

- Ô điền (fill blank): mỗi đáp án đúng **một từ**, không dấu câu, không giấu dấu nháy (`we're`), không giấu tên riêng (kể cả `hotel` trong `Lake Hotel`, `Chicago`), giữa hai ô phải có ít nhất một từ.
- A1: câu 5–8 từ; `arrangeWords` và `fillBlank` không dùng cùng một dòng; `mcTarget` phải có trong dòng của câu hỏi; câu hỏi ngữ pháp cần một grammar note có ví dụ đúng dòng đó.
- A2: ít nhất 3 dòng có `because/so/when/but/if`; chỉ 1–2 câu hỏi ngữ pháp; mỗi grammar note cần ít nhất 2 bài tập trên đúng dòng ví dụ; giải thích note phải ≥60 ký tự, hai câu, có từ khoá trong dấu backtick.
- `usefulWords.word` phải xuất hiện nguyên văn trong hội thoại (`drop off` không khớp với `drop you off`).

## File trong thư mục này

| File | Việc |
|---|---|
| `compile-lesson.mjs` | spec → `generated/dialogues/<course>/<lesson>/draft.json` |
| `build-glossary.mjs` | template + từ điển → `glossary.json` |
| `glossary-data-*.mjs` | từ điển nghĩa, cụm, tách nghĩa, mô tả nhân vật (gộp theo thứ tự tên file) |
| `specs/` | nội dung các khoá đã viết (nguồn của draft) |

## A2 v5: ô điền có cụm từ (chỉ cho khoá mới)
- Trong spec A2 đặt `a2RulesVersion: 5`. Mỗi bài cần 1-4 ô là cụm 2-3 từ (ví dụ `have to`, `information desk`), mỗi bài điền tối đa 1 ô cụm.
- Không dùng dấu câu, dấu nháy, tên riêng. Các khoá A2 cũ giữ luật một từ (v4).

### Quiz A2 v5
- **6-8 câu** (thường 8): hiểu bài 2-4, ý người nói 1-2, ngữ pháp đúng 1, đáp lại 1-2.
- **Dễ trước, khó sau** để người học không nản: quiz đi theo thứ tự câu thoại, nên đặt câu hiểu chi tiết đơn giản ở đầu bài, câu nhiều audio và câu hỏi cả bài ở cuối.
- Hiểu bài và ý người nói: đáp án tiếng Việt. Ngữ pháp và đáp lại: đáp án tiếng Anh, tối đa 10 từ.
- Câu hỏi chỉ phát 1 audio thì **không** đặt vào dòng đã có bài điền từ.
- Cần ngữ cảnh: thêm `play: [12, 13]` (2-3 dòng liền nhau, có chứa `line`). Không phát dòng mà bài điền từ phía sau mới hỏi.
- Câu ngữ pháp: chọn câu đúng cho **tình huống mới**, không chép câu thoại.

Máy không kiểm được, phải tự đọc lại:
- Không hỏi nghĩa một từ, không hỏi điều đọc thẳng trên phụ đề.
- 4 đáp án cùng dạng, ngắn (tiếng Việt khoảng dưới 8 từ), chỉ dùng từ đã học hoặc từ A1.
- Đáp án đúng diễn đạt lại ý, đáp án sai phải nghe hợp lý.
