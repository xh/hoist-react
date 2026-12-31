/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {XH} from '@xh/hoist/core';
import {useEffect, useRef} from 'react';

/**
 * In a mobile app, close an overlay on browser Back while it is the topmost one open.
 *
 * An overlay with no `onClose` still holds its place: Back does nothing while it is on top.
 * @internal
 */
export function useCloseOnBack(isOpen: boolean, onClose: () => void) {
    const onCloseRef = useRef(onClose);
    useEffect(() => {
        onCloseRef.current = onClose;
    });

    useEffect(() => {
        if (!isOpen || !XH.appSpec?.isMobileApp) return;
        return XH.routerModel.overlayBackStack.add(() => onCloseRef.current?.());
    }, [isOpen]);
}
