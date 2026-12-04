import Cluster, { classes as ClusterClasses } from './learning/Cluster';
import NumberClassification, {
    classes as NumberClassificationClasses,
} from './learning/NumberClassification';
import {
    TEXT_CLASSES as TextClasses,
    REGRESSION_CLASSES as RegressionClasses,
    IMAGE_CLASSES as ImageClasses,
    SPEECH_CLASSES as SpeechClasses,
    DECISION_TREE_CLASSES as DecisionTreeClasses,
    LOGISTIC_REGRESSION_CLASSES as LogisticRegressionClasses,
    SVM_CLASSES as SvmClasses,
} from './learning/constants';
import DataTable from './DataTable';

import blockAiLearning from '../playground/blocks/block_ai_learning';
import blockAiLearningKnn from '../playground/blocks/block_ai_learning_knn';
import blockAiLearningCluster from '../playground/blocks/block_ai_learning_cluster';
import blockAiLearningRegression from '../playground/blocks/block_ai_learning_regression';
import blockAiLearningLogisticRegression from '../playground/blocks/block_ai_learning_logistic_regression';
import blockAiLearningDecisiontree from '../playground/blocks/block_ai_learning_decisiontree';
import blockAiLearningSvm from '../playground/blocks/block_ai_learning_svm';
import blockAiUtilizeMediaPipe from '../playground/blocks/block_ai_utilize_media_pipe';
import InputPopup from './learning/InputPopup';
import _isEmpty from 'lodash/isEmpty';

Entry.MlPopup = InputPopup;
const basicBlockList = [
    blockAiLearning,
    blockAiLearningKnn,
    blockAiLearningCluster,
    blockAiLearningRegression,
    blockAiLearningLogisticRegression,
    blockAiLearningDecisiontree,
    blockAiLearningSvm,
    blockAiUtilizeMediaPipe,
];

const banClasses = [
    ...ClusterClasses,
    ...RegressionClasses,
    ...TextClasses,
    ...ImageClasses,
    ...SpeechClasses,
    ...NumberClassificationClasses,
    ...DecisionTreeClasses,
    ...LogisticRegressionClasses,
    ...SvmClasses,
];

// tfjs·libsvm·khaiii 를 쓰는 학습 모듈은 메인 번들에서 빼고, 해당 타입의 모델을
// 실제로 불러올 때 별도 청크로 받는다. 공통으로 쓰는 tfjs 는 webpack 이 따로 묶는다.
const lazyLearningModules = {
    text: () => import(/* webpackChunkName: "ai-learning-text" */ './learning/TextLearning'),
    regression: () =>
        import(/* webpackChunkName: "ai-learning-regression" */ './learning/Regression'),
    image: () => import(/* webpackChunkName: "ai-learning-image" */ './learning/ImageLearning'),
    speech: () =>
        import(/* webpackChunkName: "ai-learning-speech" */ './learning/SpeechClassification'),
    logisticRegression: () =>
        import(
            /* webpackChunkName: "ai-learning-logistic-regression" */ './learning/LogisticRegression'
        ),
    decisionTree: () =>
        import(/* webpackChunkName: "ai-learning-decision-tree" */ './learning/DecisionTree'),
    svm: () => import(/* webpackChunkName: "ai-learning-svm" */ './learning/Svm'),
};

// 청크 요청은 네트워크 상태에 따라 실패할 수 있다. webpack 은 실패한 청크를 다시 import()
// 하면 새로 요청하므로, 모델 로딩 자체가 실패하지 않도록 잠시 기다렸다가 몇 번 더 시도한다.
const LEARNING_MODULE_RETRY_COUNT = 2;
const LEARNING_MODULE_RETRY_DELAY = 500;

async function importLearningModule(type, retryCount = LEARNING_MODULE_RETRY_COUNT) {
    try {
        const { default: LearningModule } = await lazyLearningModules[type]();
        return LearningModule;
    } catch (error) {
        if (retryCount <= 0) {
            throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, LEARNING_MODULE_RETRY_DELAY));
        return importLearningModule(type, retryCount - 1);
    }
}

export default class AILearning {
    #playground;
    #categoryName = 'ai_learning';
    #labels = [];
    #url;
    #type;
    #oid;
    #modelId;
    isLoaded = false;
    isLoading = false;
    result = [];
    isEnable;
    #recordTime = 2000;
    #module = null;
    #tableData = null;
    #dataApi = undefined;

    constructor(playground, isEnable = true) {
        this.#playground = playground;
        this.isEnable = isEnable;
    }

    get labels() {
        return this.#labels;
    }

    init() {
        const blockObject = {};
        basicBlockList.forEach((value) => {
            if ('getBlocks' in value) {
                Object.assign(blockObject, value.getBlocks());
            }
        });
        Entry.block = Object.assign(Entry.block, blockObject);
    }

    setDataApi(api) {
        this.#dataApi = api;
    }

    removeAllBlocks() {
        const utilizeBlock = [];
        Object.values(Entry.ALL_AI_UTILIZE_BLOCK_LIST)
            .map((x) => Object.keys(x.getBlocks()))
            .forEach((category) => {
                category.forEach((block) => {
                    utilizeBlock.push(block);
                });
            });

        const { blocks } = EntryStatic.getAllBlocks().find(
            ({ category }) => category === 'ai_utilize'
        );
        blocks
            .filter((x) => !utilizeBlock.includes(x))
            .forEach((blockType) => {
                Entry.Utils.removeBlockByType(blockType);
            });
        this.banBlocks();
        this.destroy();
    }

    removeLearningBlocks() {
        if (!this.isLoaded) {
            return;
        }
        this.#modelId = undefined;
        const { blocks } = EntryStatic.getAllBlocks().find(
            ({ category }) => category === 'ai_utilize'
        );
        blocks
            .filter((x) => Entry.block?.[x]?.class === 'ai_learning')
            .forEach((blockType) => {
                Entry.Utils.removeBlockByType(blockType);
            });
        this.banBlocks();
        this.destroy();
    }

    async loadModel({ url, trainParam, tableData, isActive, classes }) {
        const modelPath = await this.#dataApi?.getModelDownloadUrl(url);
        if (!modelPath || !this.isEnable || !isActive) {
            return;
        }
        const type = this.#type;
        const name = this.name;
        const recordTime = this.#recordTime;

        if (type === 'text') {
            const TextLearning = await importLearningModule('text');
            this.#module = new TextLearning({
                url: modelPath,
                labels: this.#labels,
                type,
                modelId: this.#modelId,
                loadModel: this.#dataApi?.loadModel,
            });
        } else if (type === 'number') {
            this.#tableData = tableData || createDataTable(classes, name);
            this.#module = new NumberClassification({
                name,
                result: this.result,
                url: modelPath,
                trainParam,
                table: this.#tableData,
                modelId: this.#modelId,
                loadModel: this.#dataApi?.loadModel,
            });
            this.#labels = this.#module.getLabels();
        } else if (type === 'cluster') {
            this.#tableData = tableData || createDataTable(classes, name);
            this.#module = new Cluster({
                name,
                result: this.result,
                trainParam,
                table: this.#tableData,
            });
        } else if (type === 'regression') {
            this.#tableData = tableData || createDataTable(classes, name);
            const Regression = await importLearningModule('regression');
            this.#module = new Regression({
                name,
                result: this.result,
                url: modelPath,
                trainParam,
                table: this.#tableData,
            });
        } else if (type === 'image') {
            const ImageLearning = await importLearningModule('image');
            this.#module = new ImageLearning({
                url: modelPath,
                labels: this.#labels,
                type,
            });
        } else if (type === 'speech') {
            const SpeechClassification = await importLearningModule('speech');
            this.#module = new SpeechClassification({
                url: modelPath,
                labels: this.#labels,
                type,
                recordTime,
            });
        } else if (type === 'logisticRegression') {
            this.#tableData = tableData || createDataTable(classes, name);
            const LogisticRegression = await importLearningModule('logisticRegression');
            this.#module = new LogisticRegression({
                name,
                result: this.result,
                url: modelPath,
                trainParam,
                table: this.#tableData,
            });
        } else if (type === 'decisionTree') {
            this.#tableData = tableData || createDataTable(classes, name);
            const DecisionTree = await importLearningModule('decisionTree');
            this.#module = new DecisionTree({
                name,
                result: this.result,
                url: modelPath,
                trainParam,
                table: this.#tableData,
                modelId: this.#modelId,
                loadModel: this.#dataApi?.loadModel,
            });
        } else if (type === 'svm') {
            this.#tableData = tableData || createDataTable(classes, name);
            const Svm = await importLearningModule('svm');
            this.#module = new Svm({
                name,
                result: this.result,
                url: modelPath,
                trainParam,
                table: this.#tableData,
                modelId: this.#modelId,
                loadModel: this.#dataApi?.loadModel,
            });
        }

        if (this.#module) {
            this.unbanBlocks();
            this.isLoaded = true;
        }
    }
    async load(modelInfo) {
        const {
            labels,
            type,
            classes = [],
            model,
            id,
            url,
            _id,
            isActive = true,
            name,
            recordTime,
            trainParam,
            tableData,
            result,
        } = modelInfo || {};
        if (!this.#dataApi) {
            console.log('there is no dataApi');
            return;
        } else if (_isEmpty(modelInfo)) {
            console.log('empty modelInfo');
            return;
        }
        this.destroy();

        if (!labels) {
            const parsed =
                classes.length === 1 && typeof classes[0] === 'string'
                    ? JSON.parse(classes[0])
                    : classes;
            this.#labels = parsed.map(({ name }) => name);
        } else {
            this.#labels = labels;
        }
        this.#type = type;
        this.#url = url;
        this.#oid = _id;
        this.name = name;
        this.#modelId = model || id;
        this.#recordTime = recordTime;
        this.result = result;

        if (this.#playground) {
            this.#playground.reloadPlayground();
        }

        this.loadModel({ url, trainParam, tableData, isActive, classes });
    }

    async reload(url) {
        await this.#module?.reload?.(url);
    }

    openInputPopup() {
        this.#module?.openInputPopup?.();
    }

    train() {
        this.#module?.train?.();
    }

    isTrained() {
        return this.#module?.isTrained?.();
    }

    setTrainOption(type, value) {
        this.#module?.setTrainOption?.(type, value);
    }

    getTrainOption() {
        return this.#module?.getTrainOption?.();
    }

    getTableData() {
        return this.#tableData;
    }

    getTrainResult() {
        return this.#module?.getTrainResult?.();
    }

    getPredictResult(index) {
        return this.#module?.getResult?.(index);
    }

    getId() {
        return this.#modelId;
    }

    setVisible(visible) {
        this.#module?.setVisible?.(visible);
    }

    setChartVisible(visible) {
        if (visible) {
            this.#module?.openChart?.();
        } else {
            this.#module?.closeChart?.();
        }
    }

    openManager() {
        if (this.isEnable) {
            Entry.dispatchEvent('openAIUtilizeTrainManager');
        } else {
            console.log('Disabled learning for offline');
        }
    }

    async predict(obj) {
        if (this.#module && this.#module.predict) {
            this.result = await this.#module.predict(obj);
        }
        return [];
    }

    startPredict() {
        if (this.#module && this.#module.startPredict) {
            this.#module.startPredict();
        }
    }

    stopPredict() {
        if (this.#module && this.#module.stopPredict) {
            this.#module.stopPredict();
        }
    }

    unbanBlocks() {
        this.banBlocks();
        const blockMenu = getBlockMenu(this.#playground);
        if (blockMenu) {
            this.#module?.unbanBlocks?.(blockMenu);
        }
    }

    banBlocks() {
        const blockMenu = getBlockMenu(this.#playground);
        if (blockMenu) {
            banClasses.forEach((clazz) => {
                blockMenu.banClass(clazz);
            });
        }
    }

    destroy() {
        this.#labels = [];
        this.#url = null;
        this.#type = null;
        this.isLoading = false;
        this.result = [];
        this.isLoaded = false;
        this.#recordTime = 2000;
        this.#tableData = null;
        if (this.#module) {
            this.#module?.destroy?.();
            this.#module = null;
        }
    }

    toJSON() {
        if (!this.isLoaded) {
            return;
        }
        return {
            labels: this.#labels,
            url: this.#url,
            type: this.#type,
            id: this.#modelId,
            _id: this.#oid,
            recordTime: this.#recordTime,
            trainParam: this.getTrainOption(),
            result: this.getTrainResult(),
            tableData: this.#tableData,
        };
    }
}

function getBlockMenu(playground) {
    const { mainWorkspace } = playground;
    if (!mainWorkspace) {
        return;
    }

    const blockMenu = _.result(mainWorkspace, 'blockMenu');
    if (!blockMenu) {
        return;
    }
    return blockMenu;
}

function createDataTable(classes, name) {
    if (!classes.length) {
        return;
    }
    try {
        const [{ samples }] = classes;
        const [sample = {}] = samples || [];
        let data = sample.data;
        data.id = data.id || data._id;
        if (typeof data === 'string') {
            data = JSON.parse(data);
        }
        if (data && data?.id && !DataTable.getSource(data?.id)) {
            DataTable.addSource(data, false);
        }
        return data;
    } catch (e) {
        console.log('set table error', e);
    }
}
