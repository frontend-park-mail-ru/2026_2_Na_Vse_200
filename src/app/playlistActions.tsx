import { createElement } from '@navse200/my-react'
import { modals } from '../components/modal/manager.ts'
import { PlaylistDelete } from '../components/music/PlaylistDelete.tsx'
import { PlaylistForm } from '../components/music/PlaylistForm.tsx'
import { PlaylistPicker } from '../components/music/PlaylistPicker.tsx'
import { PlaylistTrackPicker } from '../components/music/PlaylistTrackPicker.tsx'
import { playlistHref } from '../features/music/catalog.ts'
import type { createSearch } from '../features/music/controllers.ts'
import type { createPlaylists, Playlist } from '../features/music/playlists.ts'
import type { VanillaRouter } from '../shared/lib/VanillaRouter.ts'
import type { createSession } from './session.ts'
import type { Track } from '../types/domain.ts'

export function createPlaylistActions(
    playlists: ReturnType<typeof createPlaylists>,
    picker: ReturnType<typeof createSearch>,
    session: ReturnType<typeof createSession>,
    router: VanillaRouter,
) {
    return {
        create() {
            if (!session.getState().user) return
            modals.open(
                <PlaylistForm
                    onSave={async details => {
                        const id = await playlists.save(details)
                        router.navigate(playlistHref(id))
                    }}
                />,
            )
        },
        changeShare: playlists.changeShare,
        addToPlaylist(track: Track) {
            if (!session.getState().user) {
                const { pathname, search } = router.getCurrentUrl()
                router.navigate('/login?next=' + encodeURIComponent(pathname + search))
                return
            }
            void playlists.loadForTrack(track.id)
            modals.open(<PlaylistPicker track={track} playlists={playlists} />)
        },
        addTracks(playlist: Playlist) {
            picker.load('', 'tracks')
            modals.open(
                <PlaylistTrackPicker
                    playlist={playlist}
                    search={picker}
                    onSave={tracks => playlists.addTracks(playlist.id, tracks)}
                />,
            )
        },
        edit(playlist: Playlist) {
            modals.open(<PlaylistForm playlist={playlist} onSave={details => playlists.save(details, playlist.id)} />)
        },
        remove(playlist: Playlist) {
            modals.open(
                <PlaylistDelete
                    playlist={playlist}
                    onDelete={async () => {
                        await playlists.remove(playlist)
                        router.navigate('/library', { replace: true })
                    }}
                />,
            )
        },
        removeTrack: playlists.removeTrack,
    }
}
