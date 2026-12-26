import type { SupabaseClient } from "@supabase/supabase-js";

export type PrivateMemory = {
  id: string;
  title: string;
  story: string;
  date: string;
  people: string[];
  place: string;
  kind: string;
  createdAt: number;
  media?: Blob;
  mediaUrl?: string;
  mediaPath?: string;
  mediaType?: string;
  mediaName?: string;
};

type MemoryRow = {
  id: string;
  user_id: string;
  source_id: string;
  title: string;
  story: string;
  memory_date: string;
  people: string[];
  place: string;
  kind: string;
  created_at: string;
  media_path: string | null;
  media_type: string | null;
  media_name: string | null;
};

const columns = "id,user_id,source_id,title,story,memory_date,people,place,kind,created_at,media_path,media_type,media_name";
const safeName = (name: string) => name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-180) || "attachment";

async function toMemory(client: SupabaseClient, row: MemoryRow): Promise<PrivateMemory> {
  let mediaUrl: string | undefined;
  if (row.media_path) {
    const { data, error } = await client.storage.from("private-memories").createSignedUrl(row.media_path, 3600);
    if (error) throw error;
    mediaUrl = data.signedUrl;
  }
  return {
    id: row.id,
    title: row.title,
    story: row.story,
    date: row.memory_date,
    people: row.people,
    place: row.place,
    kind: row.kind,
    createdAt: Date.parse(row.created_at),
    mediaUrl,
    mediaPath: row.media_path ?? undefined,
    mediaType: row.media_type ?? undefined,
    mediaName: row.media_name ?? undefined,
  };
}

export async function loadPrivateMemories(client: SupabaseClient, userId: string): Promise<PrivateMemory[]> {
  const { data, error } = await client
    .from("private_memories")
    .select(columns)
    .eq("user_id", userId)
    .order("memory_date", { ascending: false });
  if (error) throw error;
  return Promise.all((data as MemoryRow[]).map((row) => toMemory(client, row)));
}

export async function savePrivateMemory(
  client: SupabaseClient,
  userId: string,
  memory: PrivateMemory,
): Promise<PrivateMemory> {
  let mediaPath: string | null = null;
  if (memory.media) {
    if (!memory.mediaName || !memory.mediaType) throw new Error("The selected attachment is missing its file details.");
    const sourceFolder = memory.id.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 100);
    mediaPath = `${userId}/${sourceFolder}/${safeName(memory.mediaName)}`;
    const { error: uploadError } = await client.storage.from("private-memories").upload(mediaPath, memory.media, {
      contentType: memory.mediaType,
      upsert: true,
    });
    if (uploadError) throw uploadError;
  }

  const { data, error } = await client
    .from("private_memories")
    .upsert({
      user_id: userId,
      source_id: memory.id,
      title: memory.title,
      story: memory.story,
      memory_date: memory.date,
      people: memory.people,
      place: memory.place,
      kind: memory.kind,
      media_path: mediaPath,
      media_name: memory.mediaName ?? null,
      media_type: memory.mediaType ?? null,
    }, { onConflict: "user_id,source_id" })
    .select(columns)
    .single();

  if (error) {
    if (mediaPath) {
      const { error: cleanupError } = await client.storage.from("private-memories").remove([mediaPath]);
      if (cleanupError) console.error("Could not clean up an unlinked private memory attachment.");
    }
    throw error;
  }
  return toMemory(client, data as MemoryRow);
}

export async function deletePrivateMemory(client: SupabaseClient, userId: string, memory: PrivateMemory): Promise<void> {
  if (memory.mediaPath) {
    const { error: removeError } = await client.storage.from("private-memories").remove([memory.mediaPath]);
    if (removeError) throw removeError;
  }
  const { data, error } = await client
    .from("private_memories")
    .delete()
    .eq("user_id", userId)
    .eq("id", memory.id)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("This memory was not found in your account.");
}
