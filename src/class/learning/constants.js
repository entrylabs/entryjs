// 학습 모듈의 블록 class 목록과 옵션 기본값.
// 학습 모듈은 tfjs·libsvm·khaiii 를 쓰므로 모델을 불러올 때 별도 청크로 받는다(AILearning.js).
// 블록 정의와 블록 숨김 처리는 그보다 먼저 이 값들이 필요해서 가벼운 이 파일로 분리했다.

export const TEXT_CLASSES = ['ai_learning_classification', 'ai_learning_text'];

export const IMAGE_CLASSES = ['ai_learning_image'];

export const SPEECH_CLASSES = ['ai_learning_speech'];

export const REGRESSION_CLASSES = [
    'ai_learning_train',
    'ai_learning_regression',
    'regression_attr_1',
    'regression_attr_2',
    'regression_attr_3',
    'regression_attr_4',
    'regression_attr_5',
    'regression_attr_6',
    'ai_learning_train_chart',
];

export const DECISION_TREE_CLASSES = [
    'ai_learning_train',
    'ai_learning_decisiontree',
    'decisiontree_attr_1',
    'decisiontree_attr_2',
    'decisiontree_attr_3',
    'decisiontree_attr_4',
    'decisiontree_attr_5',
    'decisiontree_attr_6',
];

export const LOGISTIC_REGRESSION_CLASSES = [
    'ai_learning_train',
    'ai_learning_logistic_regression',
    'logistic_regression_attr_1',
    'logistic_regression_attr_2',
    'logistic_regression_attr_3',
    'logistic_regression_attr_4',
    'logistic_regression_attr_5',
    'logistic_regression_attr_6',
];

export const SVM_CLASSES = [
    'ai_learning_train',
    'ai_learning_svm',
    'svm_attr_1',
    'svm_attr_2',
    'svm_attr_3',
    'svm_attr_4',
    'svm_attr_5',
    'svm_attr_6',
];

export const SVM_KERNEL_STRING_TYPE = {
    LINEAR: 'linear',
    POLYNOMIAL: 'polynomial',
    RBF: 'rbf',
};

export const SVM_OPTION_DEFAULT_VALUE = {
    epochs: 30,
    batchSize: 16,
    k: 4,
    initialCentroids: 'kmpp',
    neighbors: 10,
    validationRate: 0.25,
    C: 0.00001,
    degree: 3,
    gamma: 1,
};
