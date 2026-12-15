export function createMockSupabase() {
  const rows = new Map();
  const listeners = new Set();
  const calls = [];
  const finished = [];

  let session = null;
  let failure = null;
  let hold = null;

  async function execute(operation, userId, action, patch = null) {
    calls.push({ operation, userId, patch });

    if (
      hold &&
      hold.operation === operation &&
      hold.userId === userId
    ) {
      await new Promise((resolve) => {
        hold.resolve = resolve;
      });
    }

    try {
      if (
        failure &&
        failure.operation === operation
      ) {
        const message = failure.message;
        failure = null;

        return {
          data: null,
          error: new Error(message),
        };
      }

      return {
        data: action(),
        error: null,
      };
    } finally {
      finished.push({ operation, userId });
    }
  }

  window.__settingsMock = {
    seed(userId, row) {
      rows.set(userId, { ...row });
    },

    getRow(userId) {
      return rows.get(userId) ?? null;
    },

    emit(userId, event = "SIGNED_IN") {
      session = userId
        ? { user: { id: userId } }
        : null;

      for (const listener of listeners) {
        listener(event, session);
      }
    },

    failNext(operation, message) {
      failure = { operation, message };
    },

    holdNext(operation, userId) {
      hold = {
        operation,
        userId,
        resolve: null,
      };
    },

    isBlocked() {
      return Boolean(hold?.resolve);
    },

    release() {
      const resolve = hold?.resolve;
      hold = null;
      resolve?.();
    },

    getCalls() {
      return calls;
    },

    getFinished() {
      return finished;
    },

    listenerCount() {
      return listeners.size;
    },
  };

  return {
  auth: {
    async getSession() {
      return {
        data: { session },
        error: null,
      };
    },

    async signOut() {
      window.__settingsMock.emit(null, "SIGNED_OUT");

      return {
        error: null,
      };
    },

    onAuthStateChange(callback) {
        listeners.add(callback);

        queueMicrotask(() => {
          if (listeners.has(callback)) {
            callback("INITIAL_SESSION", session);
          }
        });

        return {
          data: {
            subscription: {
              unsubscribe() {
                listeners.delete(callback);
              },
            },
          },
        };
      },
    },

    from(table) {
      if (table !== "user_settings") {
        throw new Error(`Unexpected table: ${table}`);
      }

      let userId = null;
      let patch = null;

      return {
        select() {
          return this;
        },

        eq(column, value) {
          if (column !== "user_id") {
            throw new Error("Unexpected filter.");
          }

          userId = value;
          return this;
        },

        maybeSingle() {
          return execute(
            "load",
            userId,
            () => rows.get(userId) ?? null
          );
        },

        upsert(values, options) {
          return execute(
            "initialize",
            values.user_id,
            () => {
              if (
                !rows.has(values.user_id) ||
                !options?.ignoreDuplicates
              ) {
                const { user_id, ...settings } = values;
                rows.set(user_id, settings);
              }

              return null;
            },
            values
          );
        },

        update(values) {
          patch = values;
          return this;
        },

        single() {
          return execute(
            "save",
            userId,
            () => {
              const updated = {
                ...rows.get(userId),
                ...patch,
              };

              rows.set(userId, updated);

              return updated;
            },
            patch
          );
        },
      };
    },
  };
}