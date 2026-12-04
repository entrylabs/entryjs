// EntryObject 의 이미 만든 오브젝트 목록 항목을 지금 값에 맞게 고치는 메서드.
// object.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

export default {
    /**
     * Update thumbnail view;
     */
    updateThumbnailView() {
        const thumb = this.thumbnailView_;
        const picture = this.entity.picture;
        const objectType = this.objectType;
        this.thumbUrl = '';
        if (objectType === 'sprite') {
            if (picture.thumbUrl || picture.fileurl) {
                this.thumbUrl = picture.thumbUrl || picture.fileurl;
            } else {
                const fileName = picture.filename;
                this.thumbUrl = `${Entry.defaultPath}/uploads/${fileName.substring(
                    0,
                    2
                )}/${fileName.substring(2, 4)}/thumb/${fileName}.png`;
            }
            thumb.style.backgroundImage = `url(${encodeURI(this.thumbUrl)})`;
        } else if (objectType === 'textBox') {
            const { type } = Lang || {};
            const filename = type === 'ko' ? 'text_icon_ko.svg' : 'text_icon.svg';
            this.thumbUrl = `${Entry.mediaFilePath}${filename}`;
            $(thumb).addClass('entryObjectTextBox');
        }
    },

    /**
     * Update coordinate view;
     */
    updateCoordinateView(isForced) {
        if (!this.isSelected() && !isForced) {
            return;
        }

        const view = this.coordinateView_;
        if (view && view.xInput_ && view.yInput_) {
            const originX = view.xInput_.value;
            const originY = view.yInput_.value;
            const size = view.sizeInput_.value;
            const entity = this.entity;
            const newX = entity.getX(1);
            const newY = entity.getY(1);
            const newSize = entity.getSize(1);

            if (originX != newX) {
                view.xInput_.value = newX;
            }
            if (originY != newY) {
                view.yInput_.value = newY;
            }
            if (size != newSize) {
                view.sizeInput_.value = newSize;
            }
        }
    },

    /**
     * Update rotation view;
     */
    updateRotationView(isForced) {
        if ((!this.isSelected() || !this.view_) && !isForced) {
            return;
        }
        const rotateMethod = this.getRotateMethod();
        const entity = this.entity;
        const className = 'entryRemove';

        if (rotateMethod === 'free') {
            this.rotateWrapper_.removeClass(className);
            this.rotateInput_.value = `${entity.getRotation(1)}`;
            this.directionInput_.value = `${entity.getDirection(1)}`;
        } else {
            this.rotateWrapper_.addClass(className);
            this.directionInput_.value = `${entity.getDirection(1)}`;
        }
    },

    updateRotateMethodView() {
        if (!this.rotateModeAView_) {
            return;
        }

        const SELECTED = 'selected';

        this.rotateModeAView_.removeClass(SELECTED);
        this.rotateModeBView_.removeClass(SELECTED);
        this.rotateModeCView_.removeClass(SELECTED);

        const rotateMethod = this.rotateMethod;
        if (rotateMethod === 'free') {
            this.rotateModeAView_.addClass(SELECTED);
        } else if (rotateMethod === 'vertical') {
            this.rotateModeBView_.addClass(SELECTED);
        } else {
            this.rotateModeCView_.addClass(SELECTED);
        }

        this.updateRotationView();
    },

    updateInputViews(isLocked) {
        isLocked = isLocked || this.getLock();
        const inputs = [
            this.nameView_,
            this.coordinateView_.xInput_,
            this.coordinateView_.yInput_,
            this.rotateInput_,
            this.directionInput_,
            this.coordinateView_.sizeInput_,
        ];

        if (isLocked) {
            inputs.forEach((input) => {
                input.setAttribute('disabled', 'disabled');
            });
        } else {
            inputs.forEach((input) => {
                input.removeAttribute('disabled');
            });
        }

        this.isEditing = !isLocked;
    },

    editObjectValues(activate) {
        const inputs = [
            this.nameView_,
            this.coordinateView_.xInput_,
            this.coordinateView_.yInput_,
            this.rotateInput_,
            this.directionInput_,
            this.coordinateView_.sizeInput_,
        ];

        if (activate && !this.isEditing) {
            this.isEditing = true;
        } else {
            inputs.forEach((input) => {
                input.blur(true);
            });

            this.isEditing = false;
        }
    },
};
