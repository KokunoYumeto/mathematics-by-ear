/* The shelf keeps books, the catalogue and reading positions on this device.
   The reader's app shell and recordings use independent service worker caches. */
const EarShelf = (() => {
  "use strict";
  const root = new URL("/mathematical-classics-epub/", location.href);
  const bookLimit = 64000000;
  const stores = ["titles", "files", "states", "settings"];
  let connection, temporary = false, refreshing;
  const memory = new Map(stores.map(name => [name, new Map()]));

  function database() {
    if (!connection) connection = new Promise((resolve, reject) => {
      const request = indexedDB.open("mathematics-by-ear-shelf", 1);
      request.onupgradeneeded = () => {
        for (const name of stores) request.result.createObjectStore(name);
      };
      request.onblocked = request.onerror = () => reject();
      request.onsuccess = () => {
        const db = request.result;
        if (temporary) return db.close();
        db.onversionchange = db.onclose = () => {
          db.close();
          connection = null;
        };
        resolve(db);
      };
    }).catch(() => {
      // Some private browsing modes deny IndexedDB altogether.
      temporary = true;
      return null;
    });
    return connection;
  }

  // Wait for commit, not just success of the first request. A quota error
  // must leave the previous file and its title together and usable.
  function storageError(error) {
    return Error(error?.name === "QuotaExceededError"
      ? "Storage is full. Free some space on this device and try again."
      : "The browser could not access the library. Check site storage and try again.");
  }

  function transaction(db, names, mode, run) {
    return new Promise((resolve, reject) => {
      let tx;
      try {
        tx = db.transaction(names, mode);
        tx.onabort = () => reject(storageError(tx.error));
        const request = run(name => tx.objectStore(name));
        tx.oncomplete = () => resolve(request?.result);
      } catch (error) {
        tx?.abort();
        reject(storageError(error));
      }
    });
  }

  async function read(name, key) {
    const list = name === "titles";
    if (!list && typeof key !== "string") return;
    const db = await database();
    if (!db) {
      const store = memory.get(name);
      return structuredClone(list ? [...store.values()] : store.get(key));
    }
    return transaction(db, [name], "readonly", store =>
      list ? store(name).getAll() : store(name).get(key));
  }

  async function write(entries) {
    const db = await database();
    if (!db) {
      for (const [name, key, value] of structuredClone(entries)) memory.get(name).set(key, value);
      return;
    }
    return transaction(db, entries.map(([name]) => name), "readwrite", store => {
      for (const [name, key, value] of entries) store(name).put(value, key);
    });
  }

  async function remove(key) {
    const db = await database();
    const parts = ["titles", "files", "states"];
    if (!db) {
      for (const name of parts) memory.get(name).delete(key);
      const settings = memory.get("settings");
      if (settings.get("last") === key) settings.delete("last");
      return;
    }
    return transaction(db, stores, "readwrite", store => {
      for (const name of parts) store(name).delete(key);
      const settings = store("settings"), current = settings.get("last");
      current.onsuccess = () => {
        if (current.result === key) settings.delete("last");
      };
    });
  }

  // Only these relative paths are fetchable. Never use a caller's key, a
  // link inside a book or the catalogue's "base" or "source" as a URL.
  const epub = /^books\/[a-z\d][a-z\d._-]*\.epub$/i;
  const cover = /^covers\/[a-z\d][a-z\d._-]*\.(?:jpe?g|png|webp)$/i;
  function check(books) {
    const keys = new Set();
    if (!Array.isArray(books) || !books.length || !books.every(book => {
      const item = book?.read;
      if (typeof book?.key !== "string" || !/^[a-z\d][a-z\d_-]*$/i.test(book.key)
        || keys.has(book.key) || typeof book.title !== "string" || !book.title.trim()
        || typeof item?.file !== "string" || !epub.test(item.file)
        || !Number.isSafeInteger(item.bytes) || item.bytes < 1
        || typeof item.sha256 !== "string" || !/^[a-f\d]{64}$/i.test(item.sha256)
        || (book.cover && (typeof book.cover !== "string" || !cover.test(book.cover)))) return false;
      keys.add(book.key);
      return true;
    })) throw Error("The book list is invalid. Refresh it before downloading.");
    return books;
  }

  async function fetchBytes(path, limit, timeout) {
    if (!/^https?:$/.test(root.protocol)) throw Error("Open the reader online to get books.");
    if (path !== "books.json" && !epub.test(path) && !cover.test(path))
      throw Error("The requested file is outside the library.");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(new URL(path, root), {
        mode: "same-origin", credentials: "omit", redirect: "error", cache: "no-store",
        referrerPolicy: "no-referrer", signal: controller.signal
      });
      if (!response.ok) throw Error("The library returned HTTP " + response.status + ". Try again later.");
      const reader = response.body.getReader(), chunks = [];
      let size = 0;
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > limit) {
          controller.abort();
          throw Error("The download exceeds its expected size. Refresh the book list and try again.");
        }
        chunks.push(value);
      }
      return new Blob(chunks);
    } catch (error) {
      if (error.name === "TypeError" || error.name === "AbortError")
        throw Error("The library could not be reached. Check the connection and try again.");
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  async function thumbnail(book, previous) {
    if (!book.cover) return "";
    try {
      const image = await fetchBytes(book.cover, 512000, 7000);
      const type = "image/" + book.cover.split(".").pop().toLowerCase().replace(/^jpg$/, "jpeg");
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(image.slice(0, image.size, type));
      });
    } catch {
      // A missing thumbnail must never make the text unavailable.
      return previous?.cover === book.cover ? previous.coverURL : "";
    }
  }

  async function update(old) {
    const raw = await fetchBytes("books.json", 2000000, 15000);
    let data;
    try { data = JSON.parse(await raw.text()); }
    catch { throw Error("Could not read the book list. Please try again later."); }
    const books = check(data?.books);
    const prior = new Map(old?.map(book => [book.key, book]));
    await Promise.all(books.map(async book => {
      book.coverURL = await thumbnail(book, prior.get(book.key));
    }));
    await write([["settings", "catalog", books]]);
    return books;
  }

  async function catalog(refresh = false) {
    const old = await read("settings", "catalog");
    if (old && !refresh) return check(old);
    if (!refreshing) refreshing = update(old).finally(() => { refreshing = null; });
    return refreshing;
  }

  async function digest(bytes) {
    if (!globalThis.crypto?.subtle) throw Error("Use HTTPS to verify and save books.");
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, "0")).join("");
  }

  async function save(source, title) {
    if (!source?.size || source.size > bookLimit) throw Error("Choose a nonempty file up to 64 MB.");
    // Snapshot the contents. A reference to a file selected on the phone
    // could become unreadable if the original were later moved or deleted.
    const bytes = await source.arrayBuffer();
    const key = "local:" + await digest(bytes);
    const {name, type, lastModified} = source;
    const file = new File([bytes], name, {type, lastModified});
    await keep(key, file, title || name, "");
    return key;
  }

  async function keep(key, file, title, coverURL) {
    const info = {key, title, bytes: file.size, name: file.name, coverURL};
    await write([["files", key, file], ["titles", key, info]]);
  }

  async function download(key) {
    const book = (await catalog()).find(row => row.key === key);
    if (!book) throw Error("This book is not in the list. Refresh the list and try again.");
    const {file: path, bytes, sha256} = book.read;
    if (bytes > bookLimit) throw Error("This book exceeds the reader’s 64 MB limit.");
    const body = await fetchBytes(path, bytes, 120000);
    if (body.size !== bytes || await digest(await body.arrayBuffer()) !== sha256.toLowerCase())
      throw Error("The download did not match the book list. Refresh the list and try again.");
    const file = new File([body], path.split("/").pop(), {type: "application/epub+zip"});
    await keep(key, file, book.title, book.coverURL);
    return file;
  }

  return Object.freeze({
    catalog, download, save, remove,
    get temporary() { return temporary; },
    stored: () => read("titles"),
    file: async key => (await read("files", key)) ?? null,
    getState: async key => (await read("states", key)) ?? {},
    putState: (key, state) => write([["states", key, state]]),
    last: async () => (await read("settings", "last")) ?? null,
    setLast: key => write([["settings", "last", key]])
  });
})();
