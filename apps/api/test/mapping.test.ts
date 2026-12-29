import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { as, assertRefused, createShade, itemIds, users } from "./helpers.js";

async function mappingBody(change: object = {}) {
  const shade = await createShade({ name: randomUUID() });
  return {
    name: "My map",
    notes: "For the meeting",
    productFormatItemId: itemIds.TG,
    shadeIds: [shade.id],
    viewMode: "season",
    showPhoto: false,
    hideProductName: false,
    ...change,
  };
}
const saveMap = async (user = users.pid) => (await as(user).post("/mappings", await mappingBody())).data.id as string;

describe("mappings", () => {
  it("saves a map that opens again with its shades", async () => {
    const id = await saveMap();
    const { status, data } = await as(users.pid).get(`/mappings/${id}`);
    assert.equal(status, 200);
    assert.equal(data.name, "My map");
    assert.equal(data.shades.length, 1);
  });

  it("lists the maps of the system and only the user's own", async () => {
    await saveMap(users.pid);
    const own = await as(users.pid).get("/mappings");
    const other = await as(users.otherPid).get("/mappings");
    assert.deepEqual([own.data.counts.all, own.data.counts.mine], [2, 1]);
    assert.deepEqual([other.data.counts.all, other.data.counts.mine], [1, 0]);
  });

  it("changes and deletes the user's own map", async () => {
    const id = await saveMap();
    await as(users.pid).patch(`/mappings/${id}`, await mappingBody({ name: "New name" }));
    assert.equal((await as(users.pid).get(`/mappings/${id}`)).data.name, "New name");
    await as(users.pid).delete(`/mappings/${id}`);
    assertRefused(await as(users.pid).get(`/mappings/${id}`), 404, "MAPPING_NOT_FOUND");
  });

  it("refuses a name the user already has, but allows it for another user", async () => {
    await saveMap(users.pid);
    assertRefused(await as(users.pid).post("/mappings", await mappingBody()), 409, "MAPPING_NAME_TAKEN");
    assert.equal((await as(users.otherPid).post("/mappings", await mappingBody())).status, 201);
  });

  it("refuses shades of another sub-category", async () => {
    assertRefused(await as(users.pid).post("/mappings", await mappingBody({ productFormatItemId: itemIds.V })), 422, "MAPPING_FORMAT_MISMATCH");
  });

  it("answers not found for the map of someone else, also for admin", async () => {
    const id = await saveMap(users.pid);
    assertRefused(await as(users.admin).get(`/mappings/${id}`), 404, "MAPPING_NOT_FOUND");
    assertRefused(await as(users.otherPid).delete(`/mappings/${id}`), 404, "MAPPING_NOT_FOUND");
    assertRefused(await as(users.otherPid).patch(`/mappings/${id}`, await mappingBody()), 404, "MAPPING_NOT_FOUND");
    assert.equal((await as(users.pid).get(`/mappings/${id}`)).status, 200);
  });
});

describe("mapping folders", () => {
  const createFolder = async (user = users.pid) => (await as(user).post("/mapping-folders", { name: "Launch" })).data.id as string;

  it("keeps the map when its folder is deleted", async () => {
    const id = await saveMap();
    const folderId = await createFolder();
    await as(users.pid).put(`/mappings/${id}/folder`, { folderId });
    assert.equal((await as(users.pid).get(`/mappings?folderId=${folderId}`)).data.pagination.total, 1);
    await as(users.pid).delete(`/mapping-folders/${folderId}`);
    assert.equal((await as(users.pid).get(`/mappings/${id}`)).status, 200);
  });

  it("refuses a folder name the user already has", async () => {
    await createFolder();
    assertRefused(await as(users.pid).post("/mapping-folders", { name: "Launch" }), 409, "FOLDER_NAME_TAKEN");
  });

  it("refuses to move a map to the folder of someone else", async () => {
    const id = await saveMap(users.pid);
    const folderId = await createFolder(users.otherPid);
    assertRefused(await as(users.pid).put(`/mappings/${id}/folder`, { folderId }), 404, "FOLDER_NOT_FOUND");
  });
});
