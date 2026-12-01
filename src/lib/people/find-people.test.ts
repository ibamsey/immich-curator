import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/deduction/names", () => ({
  findPeopleByParsedName: vi.fn(),
}));

vi.mock("@/lib/immich/people", () => ({
  getPerson: vi.fn(),
}));

vi.mock("@/lib/immich/assets", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/gramps/links", () => ({
  getPersonLink: vi.fn(),
  getPersonLinkByHandle: vi.fn(),
}));

vi.mock("@/lib/gramps/client", () => ({
  getPerson: vi.fn(),
  searchPeople: vi.fn(),
  findListedPerson: vi.fn(),
  personDisplayName: (person: {
    primary_name?: { first_name?: string; surname_list?: Array<{ surname?: string }> };
  }) => {
    const first = person.primary_name?.first_name ?? "";
    const surname = person.primary_name?.surname_list?.[0]?.surname ?? "";
    return [first, surname].filter(Boolean).join(" ") || "Unnamed";
  },
}));

import { getCurrentUser } from "@/lib/immich/assets";
import { getPerson as getImmichPerson } from "@/lib/immich/people";
import {
  findListedPerson,
  getPerson as getGrampsPerson,
  searchPeople,
} from "@/lib/gramps/client";
import { getPersonLink, getPersonLinkByHandle } from "@/lib/gramps/links";
import { findPeopleByParsedName } from "@/lib/deduction/names";
import { findPeople, FindPeopleInputError } from "@/lib/people/find-people";

const immichId = "11111111-1111-4111-8111-111111111111";

const immichPerson = {
  id: immichId,
  name: "Ada Lovelace",
  birthDate: null,
  thumbnailPath: "",
  isHidden: false,
};

const grampsPerson = {
  handle: "HANDLE1",
  gramps_id: "I0042",
  primary_name: { first_name: "Ada", surname_list: [{ surname: "Lovelace" }] },
};

describe("findPeople", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("uses parsed-name search for a name query", async () => {
    vi.mocked(findPeopleByParsedName).mockResolvedValue([
      {
        displayName: "Ada Lovelace",
        link: "unlinked-pair",
        immich: { id: immichId, name: "Ada Lovelace" },
        gramps: { handle: "HANDLE1", id: "I0042", name: "Ada Lovelace" },
      },
    ]);

    const result = await findPeople({ name: "Ada" });

    expect(findPeopleByParsedName).toHaveBeenCalledWith("Ada");
    expect(result.people).toEqual([
      {
        displayName: "Ada Lovelace",
        link: "unlinked-pair",
        immich: { id: immichId, name: "Ada Lovelace" },
        gramps: { handle: "HANDLE1", id: "I0042", name: "Ada Lovelace" },
      },
    ]);
  });

  it("joins an Immich id to the linked Gramps person", async () => {
    vi.mocked(getImmichPerson).mockResolvedValue(immichPerson);
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: "owner-1",
      email: "geoff@example.com",
      name: "Geoff",
    });
    vi.mocked(getPersonLink).mockResolvedValue({
      immichOwnerId: "owner-1",
      immichPersonId: immichId,
      grampsPersonHandle: "HANDLE1",
    });
    vi.mocked(getGrampsPerson).mockResolvedValue(grampsPerson);

    const result = await findPeople({ id: immichId });

    expect(result.people).toEqual([
      {
        displayName: "Ada Lovelace",
        link: "linked",
        immich: expect.objectContaining({ id: immichId, name: "Ada Lovelace" }),
        gramps: { handle: "HANDLE1", id: "I0042", name: "Ada Lovelace" },
      },
    ]);
    expect(result.people[0]?.immich).toHaveProperty("parsed");
    expect(getPersonLinkByHandle).not.toHaveBeenCalled();
  });

  it("returns an empty list for an unknown id", async () => {
    vi.mocked(getGrampsPerson).mockRejectedValue(Object.assign(new Error("missing"), { status: 404 }));
    vi.mocked(searchPeople).mockResolvedValue([]);
    vi.mocked(findListedPerson).mockResolvedValue(null);

    const result = await findPeople({ id: "I9999" });

    expect(result.people).toEqual([]);
    expect(getImmichPerson).not.toHaveBeenCalled();
  });

  it("rejects a call that sets both or neither", async () => {
    await expect(findPeople({})).rejects.toBeInstanceOf(FindPeopleInputError);
    await expect(findPeople({ name: "Ada", id: "I0042" })).rejects.toBeInstanceOf(
      FindPeopleInputError,
    );
    expect(findPeopleByParsedName).not.toHaveBeenCalled();
  });
});
