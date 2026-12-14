const path = require('path');
const autoprefixer = require('autoprefixer');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const { WebpackManifestPlugin } = require('webpack-manifest-plugin');
const webpack = require('webpack');
const CopyPlugin = require('copy-webpack-plugin');

module.exports = {
    entry: {
        entry: './src/entry.js',
    },
    output: {
        path: path.resolve('./dist'),
        // 'auto': 메인 스레드는 src/entry.js 가 정한 경로를, 워커는 자기 파일 위치(self.location)를
        // 기준으로 지연 청크를 찾는다. '/dist/' 로 고정하면 호스트가 /lib/entry-js/dist/ 처럼
        // 다른 경로에 둘 때 워커가 의존 청크를 importScripts 하지 못한다.
        publicPath: 'auto',
        filename: '[name].js',
        // 출력하기 전에 지난 빌드의 파일을 지운다. 예전에는 clean-webpack-plugin 1 이 시작할 때 dist 를 지웠다.
        clean: true,
    },
    resolve: {
        fallback: {
            fs: false,
            path: false,
            crypto: false,
            buffer: false,
            perf_hooks: false,
            buffer: require.resolve('buffer/'),
        },
        extensions: ['.ts', '.tsx', '.js', '.json'],
        mainFields: ['jsnext:main', 'browser', 'main'],
    },
    module: {
        rules: [
            {
                test: /\.js$/,
                use: [
                    {
                        loader: 'webpack-strip-block',
                        options: {
                            start: 'IGNORE_WEBPACK:START',
                            end: 'IGNORE_WEBPACK:END',
                        },
                    },
                    {
                        loader: 'babel-loader',
                        options: {
                            configFile: path.resolve(__dirname, '..', '.babelrc'),
                        },
                    },
                ],
            },
            {
                test: /\.(ico|png|jpg|jpeg|gif|svg|woff|woff2|ttf|eot|cur)(\?v=[0-9]\.[0-9]\.[0-9])?$/,
                type: 'asset',
                parser: {
                    dataUrlCondition: {
                        maxSize: 10000, // 10kb
                    },
                },
                generator: {
                    filename: '[hash][ext]',
                },
            },
            {
                test: /\.tsx?$/,
                loader: 'ts-loader',
                exclude: /node_modules/,
                options: { transpileOnly: true },
            },
            {
                test: /\.(css|less)$/,
                use: [
                    {
                        loader: MiniCssExtractPlugin.loader,
                        options: {
                            publicPath: '../',
                        },
                    },
                    {
                        loader: 'css-loader',
                        options: {
                            url: false,
                            sourceMap: false,
                        },
                    },
                    {
                        loader: require.resolve('postcss-loader'),
                        options: {
                            postcssOptions: {
                                plugins: [
                                    require('postcss-flexbugs-fixes'),
                                    // cssnano 5+ 의 기본 preset 은 선언 순서를 정렬한다. 기존(cssnano 4) 출력과 같게 끈다.
                                    require('cssnano')({
                                        preset: ['default', { cssDeclarationSorter: false }],
                                    }),
                                    // 대상 브라우저는 package.json 의 browserslist 를 따른다.
                                    autoprefixer({
                                        flexbox: 'no-2009',
                                        remove: false,
                                    }),
                                ],
                            },
                        },
                    },
                    {
                        loader: 'less-loader',
                        options: {
                            sourceMap: false,
                            lessOptions: {
                                // less 4 는 괄호 밖의 나눗셈을 계산하지 않는다(parens-division).
                                // 기존 less 3 과 같은 결과를 내도록 항상 계산한다.
                                math: 'always',
                            },
                        },
                    },
                ],
            },
        ],
    },
    externals: {
        react: 'React',
        'react-dom': 'ReactDOM',
        '@entrylabs/tool': 'EntryTool',
        'entry-paint': 'EntryPaint',
        '@entrylabs/sound-editor': 'EntrySoundEditor',
        '@entrylabs/legacy-video': 'EntryVideoLegacy',
    },
    plugins: [
        new WebpackManifestPlugin(),
        new webpack.ProvidePlugin({
            Buffer: ['buffer', 'Buffer'],
        }),
        new MiniCssExtractPlugin({
            filename: '[name].css',
            chunkFilename: '[id].css',
        }),
        new CopyPlugin({
            patterns: [
                {
                    from: path.join(
                        __dirname,
                        '..',
                        'node_modules',
                        'khaiii',
                        'dist',
                        'libkhaiii.wasm'
                    ),
                    to: path.join(__dirname, '..', 'dist', 'libkhaiii.wasm'),
                    toType: 'file',
                },
            ],
        }),
    ],
};
