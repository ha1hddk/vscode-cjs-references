# Đóng extension thành .vsix (zip theo chuẩn VSIX) mà không cần vsce.
import os, zipfile
root = os.path.dirname(os.path.abspath(__file__))
version = __import__('json').load(open(os.path.join(root, 'extension', 'package.json')))['version']
manifest = f'''<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011" xmlns:d="http://schemas.microsoft.com/developer/vsx-schema-design/2011">
  <Metadata>
    <Identity Language="en-US" Id="cjs-refs" Version="{version}" Publisher="local" />
    <DisplayName>CommonJS references</DisplayName>
    <Description xml:space="preserve">Find All References for functions exported as module.exports = {{ name }} in JavaScript.</Description>
    <Categories>Other</Categories>
    <GalleryFlags>Public</GalleryFlags>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value="^1.80.0" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="workspace" />
    </Properties>
  </Metadata>
  <Installation><InstallationTarget Id="Microsoft.VisualStudio.Code" /></Installation>
  <Dependencies />
  <Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true" /></Assets>
</PackageManifest>
'''
types = '''<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension=".json" ContentType="application/json" /><Default Extension=".js" ContentType="application/javascript" /><Default Extension=".vsixmanifest" ContentType="text/xml" /></Types>
'''
out = os.path.join(root, f'cjs-refs-{version}.vsix')
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml', types)
    z.writestr('extension.vsixmanifest', manifest)
    z.write(os.path.join(root, 'extension', 'package.json'), 'extension/package.json')
    # tsserver tìm plugin theo tên trong node_modules của extension.
    for n in ('index.js', 'package.json'):
        z.write(os.path.join(root, 'plugin', n), f'extension/node_modules/cjs-refs-plugin/{n}')
print(out)
