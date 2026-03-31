(function () {
  function toSerializable(value, seen = new WeakSet()) {
    if (value === null || value === undefined) {
      return value;
    }

    const valueType = typeof value;

    if (valueType === "string" || valueType === "number" || valueType === "boolean") {
      return value;
    }

    if (valueType === "bigint") {
      return value.toString();
    }

    if (valueType === "function" || valueType === "symbol") {
      return null;
    }

    if (valueType !== "object") {
      return value;
    }

    if (seen.has(value)) {
      return "[Circular]";
    }

    seen.add(value);

    if (Object.prototype.toString.call(value) === "[object Arguments]") {
      return Array.from(value, item => toSerializable(item, seen));
    }

    if (Array.isArray(value)) {
      return value.map(item => toSerializable(item, seen));
    }

    const output = {};

    Object.keys(value).forEach(key => {
      output[key] = toSerializable(value[key], seen);
    });

    return output;
  }

  function safeClone(value) {
    return toSerializable(value);
  }

  function sendEvent(args) {
    window.postMessage(
      {
        type: "GTM_EVENT",
        payload: safeClone(args)
      },
      "*"
    );
  }

  function hookDataLayer(dataLayer) {
    if (!Array.isArray(dataLayer) || dataLayer.__gtmTrackerHooked) {
      return;
    }

    Object.defineProperty(dataLayer, "__gtmTrackerHooked", {
      value: true,
      enumerable: false,
      configurable: true
    });

    dataLayer.forEach(item => {
      sendEvent([item]);
    });

    const originalPush = dataLayer.push;

    dataLayer.push = function () {
      const args = Array.from(arguments);

      sendEvent(args);

      return originalPush.apply(this, args);
    };
  }

  let currentDataLayer = window.dataLayer || [];
  hookDataLayer(currentDataLayer);

  Object.defineProperty(window, "dataLayer", {
    configurable: true,
    get() {
      return currentDataLayer;
    },
    set(value) {
      currentDataLayer = Array.isArray(value) ? value : [];
      hookDataLayer(currentDataLayer);
    }
  });
})();