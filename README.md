# CommonJS references (VS Code)

Language service của TypeScript (cái VS Code dùng cho JavaScript) không tìm được chỗ gọi của hàm xuất kiểu
`module.exports = { tenHam }`: Shift+F12 từ chỗ khai báo chỉ ra chính tệp đó, từ chỗ gọi thì rỗng. Lỗi có ở TypeScript
5.8, 6.0 (bản đi kèm VS Code 1.143) và 7.0.

Extension này nạp một plugin tsserver bù riêng "Find All References" cho tệp JavaScript: tìm mọi chỗ có cùng tên trong
project rồi giữ chỗ nào mà Go to Definition dẫn về đúng chỗ khai báo. Hàm trùng tên ở service khác không bị lẫn.
Với tệp JavaScript, danh sách chỉ gồm chỗ dùng: bỏ dòng khai báo, dòng `module.exports` và tệp test (`tests/`,
`__tests__/`, `*.test.js`, `*.spec.js`). Không vá đổi tên (F2).

Phím tắt VS Code: F12 ở chỗ gọi nhảy tới định nghĩa; F12 ngay tại chỗ định nghĩa mở danh sách chỗ dùng
(`editor.gotoLocation.alternativeDefinitionCommand`); Shift+F12 mở danh sách chỗ dùng dạng xem nhanh;
Shift+Alt+F12 mở danh sách ở thanh bên. Không chạy với TypeScript Native Preview (TS 7 bản Go không nạp plugin JavaScript).

## Cài

Máy mới (không cần clone):

```bash
curl -fsSL https://raw.githubusercontent.com/ha1hddk/vscode-cjs-references/main/install.sh | bash
```

Trong repo đã clone: `./install.sh`. Cài xong chạy "TypeScript: Restart TS Server" trong VS Code.

## Cấu trúc

- `plugin/index.js` — plugin tsserver.
- `extension/package.json` — extension khai `typescriptServerPlugins`, không có code chạy riêng.
- `build.py` — đóng `.vsix` bằng Python, không cần `vsce`.
