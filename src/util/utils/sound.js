'use strict';

// 배경음·효과음 재생과 음량

import _clamp from 'lodash/clamp';

Entry.Utils.setVolume = function (volume) {
    this._volume = _clamp(volume, 0, 1);

    Entry.soundInstances
        .getAllValues()
        .filter(({ soundType }) => !soundType)
        .forEach((instance) => {
            instance.volume = this._volume;
        });
};

Entry.Utils.getVolume = function () {
    if (this._volume || this._volume === 0) {
        return this._volume;
    }
    return 1;
};

Entry.Utils.playBGM = function (id, option = {}) {
    const instance = createjs.Sound.play(id, Object.assign({ volume: 1 }, option));
    return instance;
};

Entry.Utils.addBGMInstances = function (instance, sprite = 'global') {
    Entry.bgmInstances.add(sprite, instance);
    instance.on('complete', () => {
        Entry.bgmInstances.deleteItemByKeyAndValue(sprite, instance);
    });
};

Entry.Utils.forceStopBGM = function () {
    _.each([...Entry.bgmInstances.getAllValues()], (instance) => {
        instance?.dispatchEvent?.('complete');
        instance?.stop?.();
    });
    Entry.bgmInstances.clear();
};

Entry.Utils.forceStopSounds = function () {
    _.each([...Entry.soundInstances.getAllValues()], (instance) => {
        instance?.dispatchEvent?.('complete');
        instance?.stop?.();
    });
    Entry.soundInstances.clear();
};

Entry.Utils.playSound = function (id, option = {}) {
    const instance = createjs.Sound.play(id, Object.assign({ volume: this._volume }, option));
    if (instance.sourceNode?.playbackRate) {
        instance.sourceNode.playbackRate.value = Entry.playbackRateValue;
    }
    return instance;
};

Entry.Utils.addSoundInstances = function (instance, sprite = 'global') {
    Entry.soundInstances.add(sprite, instance);
    instance.on('complete', () => {
        Entry.soundInstances.deleteItemByKeyAndValue(sprite, instance);
    });
};

Entry.Utils.pauseSoundInstances = function () {
    Entry.soundInstances.getAllValues().forEach((instance) => {
        instance.paused = true;
    });
    Entry.bgmInstances.getAllValues().forEach((instance) => {
        instance.paused = true;
    });
};

Entry.Utils.recoverSoundInstances = function () {
    Entry.soundInstances.getAllValues().forEach((instance) => {
        instance.paused = false;
        if (instance.sourceNode?.playbackRate) {
            instance.sourceNode.playbackRate.value = Entry.playbackRateValue;
        }
    });
    Entry.bgmInstances.getAllValues().forEach((instance) => {
        instance.paused = false;
    });
};
