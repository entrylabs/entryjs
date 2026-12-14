'use strict';

const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');

// webpack-cli 5 는 모르는 CLI 인자(--webgl=true)를 거부하므로 환경 변수로 받는다.
const isWebGLEnabled = process.env.ENTRY_WEBGL === 'true';
const templateName = (() => {
    if (process.env.NODE_ENV === 'serve') {
        return isWebGLEnabled ? 'example_webgl.ejs' : 'example.ejs';
    } else {
        return 'example_mini.ejs';
    }
})();
const template = path.resolve('example', templateName);
const devServerPort = 8080;

module.exports = {
    mode: 'development',
    module: {
        rules: [],
    },
    plugins: [
        new HtmlWebpackPlugin({
            template,
            title: 'Entry Example',
            filename: path.resolve('dist', 'index.html'),
            inject: false,
            hash: true,
        }),
    ],
    devServer: {
        static: {
            directory: path.join(__dirname, '../'),
            watch: {
                ignored: /[\\/](node_modules|\.git)[\\/]/,
            },
        },
        port: devServerPort,
        historyApiFallback: true,
        devMiddleware: {
            publicPath: '/',
        },
        // webpack-dev-server 5 는 proxy 를 배열로만 받는다.
        proxy: [
            {
                context: ['/lib/entry-js'],
                target: `http://localhost:${devServerPort}`,
                pathRewrite: { '^/lib/entry-js': '' },
            },
            {
                context: ['/dist'],
                target: `http://localhost:${devServerPort}`,
                pathRewrite: { '^/dist': '' },
            },
        ],
    },
    devtool: 'source-map',
};
