const http = require('http');
const httpProxy = require('http-proxy');
const url = require('url');

const PORT = process.env.PORT || 3000;

// プロキシサーバーの作成
const proxy = httpProxy.createProxyServer({
    changeOrigin: true,
    autoRewrite: true,
    followRedirects: true
});

const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const targetUrl = parsedUrl.query.url;

    // トップページ（URLパラメータがない時）の処理
    if (!targetUrl) {
        // もしiframe内のリクエスト（画像やJSなど）が直撃した場合はリレーを試みる
        if (req.headers.referer) {
            const refererUrl = url.parse(req.headers.referer, true);
            const originalTarget = refererUrl.query.url;
            if (originalTarget) {
                const targetObj = url.parse(originalTarget);
                proxy.web(req, res, { target: `${targetObj.protocol}//${targetObj.host}` });
                return;
            }
        }
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Error: URL parameter is missing.');
        return;
    }

    let targetObj;
    try {
        targetObj = url.parse(targetUrl);
    } catch (e) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Error: Invalid URL.');
        return;
    }

    // 🕵️‍♂️ 偽装ヘッダーの埋め込み
    req.headers['user-agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    req.headers['host'] = targetObj.host;

    // リクエストURLをターゲットのパスに書き換える
    req.url = targetObj.path;

    // ターゲットサイトへそのまま通信を丸投げ（ミラーリング）
    proxy.web(req, res, {
        target: `${targetObj.protocol}//${targetObj.host}`
    });
});

// エラーハンドリング（サイトがブロックされたり落ちたりした時用）
proxy.on('error', (err, req, res) => {
    if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end('Bypass KOIN Error: ページを読み込めませんでした。再度リロードを試すか、URLを確認してください。');
});

// レスポンスが返ってきた時の処理（クッキーやセキュリティ制限の解除）
proxy.on('proxyRes', (proxyRes, req, res) => {
    // 枠内表示を禁止する各種セキュリティヘッダー（規制）を完全に強制削除
    delete proxyRes.headers['x-frame-options'];
    delete proxyRes.headers['content-security-policy'];
    proxyRes.headers['Access-Control-Allow-Origin'] = '*';
});

server.listen(PORT, () => {
    console.log(`=============================================================`);
    console.log(` ⚙️  Bypass KOIN Engine V2 : RUNNING (Full-Mirroring Mode)`);
    console.log(`=============================================================`);
});