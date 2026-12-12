// Published SDK identifiers retained when the portal renamed surviving operations.
export const publishedOperationIds: Readonly<Record<string, string>> = {
  "delete /1/mail_hostings/{service_mail}/mailboxes/{mailbox}/invitations/{invitation_webmail}": "Mail/ServicesDeleteAnInvitation",
  "delete /1/radios/{radio_product_id}/stations/{station_id}/transcoding": "delete_1_radios_radio_product_id_stations_station_id_transcoding",
  "delete /1/radios/{radio_product_id}/stations/{station_id}/transcoding/{stream_id}": "delete_1_radios_radio_product_id_stations_station_id_transcoding_stream_id",
  "delete /1/vod/channel/{channel}/browse": "delete_1_vod_channel_channel_browse",
  "delete /1/vod/channel/{channel}/browse/trash": "delete_1_vod_channel_channel_browse_trash",
  "delete /1/vod/channel/{channel}/browse/trash/restore": "delete_1_vod_channel_channel_browse_trash_restore",
  "delete /1/vod/channel/{channel}/browse/trash/{file}": "delete_1_vod_channel_channel_browse_trash_file",
  "delete /1/vod/channel/{channel}/browse/{file}": "delete_1_vod_channel_channel_browse_file",
  "delete /1/vod/channel/{channel}/callback": "delete_1_vod_channel_channel_callback",
  "delete /1/vod/channel/{channel}/callback/log": "delete_1_vod_channel_channel_callback_log",
  "delete /1/vod/channel/{channel}/callback/log/{callbackLog}": "delete_1_vod_channel_channel_callback_log_callbackLog",
  "delete /1/vod/channel/{channel}/callback/{callback}": "delete_1_vod_channel_channel_callback_callback",
  "delete /1/vod/channel/{channel}/encoding": "delete_1_vod_channel_channel_encoding",
  "delete /1/vod/channel/{channel}/encoding/{encoding}": "delete_1_vod_channel_channel_encoding_encoding",
  "delete /1/vod/channel/{channel}/folder/{folder}": "delete_1_vod_channel_channel_folder_folder",
  "delete /1/vod/channel/{channel}/folder/{folder}/encoding": "delete_1_vod_channel_channel_folder_folder_encoding",
  "delete /1/vod/channel/{channel}/folder/{folder}/encoding/{encoding}": "delete_1_vod_channel_channel_folder_folder_encoding_encoding",
  "delete /1/vod/channel/{channel}/folder/{folder}/logo": "delete_1_vod_channel_channel_folder_folder_logo",
  "delete /1/vod/channel/{channel}/ftp/user/{ftpUser}": "delete_1_vod_channel_channel_ftp_user_ftpUser",
  "delete /1/vod/channel/{channel}/logo": "delete_1_vod_channel_channel_logo",
  "delete /1/vod/channel/{channel}/logo/{logo}": "delete_1_vod_channel_channel_logo_logo",
  "delete /1/vod/channel/{channel}/media/{media}": "delete_1_vod_channel_channel_media_media",
  "delete /1/vod/channel/{channel}/media/{media}/chapter": "delete_1_vod_channel_channel_media_media_chapter",
  "delete /1/vod/channel/{channel}/media/{media}/chapter/{chapter}": "delete_1_vod_channel_channel_media_media_chapter_chapter",
  "delete /1/vod/channel/{channel}/media/{media}/subtitle": "delete_1_vod_channel_channel_media_media_subtitle",
  "delete /1/vod/channel/{channel}/media/{media}/subtitle/{subtitle}": "delete_1_vod_channel_channel_media_media_subtitle_subtitle",
  "delete /1/vod/channel/{channel}/player/{player}": "delete_1_vod_channel_channel_player_player",
  "delete /1/vod/channel/{channel}/player/{player}/ad": "delete_1_vod_channel_channel_player_player_ad",
  "delete /1/vod/channel/{channel}/player/{player}/ad/{ad}": "delete_1_vod_channel_channel_player_player_ad_ad",
  "delete /1/vod/channel/{channel}/playlist": "delete_1_vod_channel_channel_playlist",
  "delete /1/vod/channel/{channel}/playlist/detach": "delete_1_vod_channel_channel_playlist_detach",
  "delete /1/vod/channel/{channel}/playlist/{playlist}": "delete_1_vod_channel_channel_playlist_playlist",
  "delete /1/vod/channel/{channel}/playlist/{playlist}/detach": "delete_1_vod_channel_channel_playlist_playlist_detach",
  "delete /1/vod/channel/{channel}/playlist/{playlist}/image": "delete_1_vod_channel_channel_playlist_playlist_image",
  "delete /1/vod/channel/{channel}/share/{share}": "delete_1_vod_channel_channel_share_share",
  "get /1/ai": "AI/ToolsListAllYourLLMAPI",
  "get /1/ai/models": "AI/ToolsListModels",
  "get /1/ai/{product_id}/consumptions": "AI/ToolsListAllConsumptions",
  "get /1/ai/{product_id}/openai/models": "AI/ToolsListModelsdeprecated",
  "get /1/ai/{product_id}/results/{batch_id}": "AI/ToolsGetTheResultOfAnAsyncModelBatch",
  "get /1/ai/{product_id}/results/{batch_id}/download": "AI/ToolsDownloadTheOutputResultOfAnAsyncModelBatch",
  "get /1/app-information/applications/version-types": "get_1_app_information_applications_version_types",
  "get /1/my_ksuite/{my_k_suite_id}": "get_1_my_ksuite_my_k_suite_id",
  "get /1/vod/category": "get_1_vod_category",
  "get /1/vod/channel": "get_1_vod_channel",
  "get /1/vod/channel/{channel}": "get_1_vod_channel_channel",
  "get /1/vod/channel/{channel}/browse": "get_1_vod_channel_channel_browse",
  "get /1/vod/channel/{channel}/browse/breadcrumb": "get_1_vod_channel_channel_browse_breadcrumb",
  "get /1/vod/channel/{channel}/browse/trash": "get_1_vod_channel_channel_browse_trash",
  "get /1/vod/channel/{channel}/browse/tree": "get_1_vod_channel_channel_browse_tree",
  "get /1/vod/channel/{channel}/browse/{file}": "get_1_vod_channel_channel_browse_file",
  "get /1/vod/channel/{channel}/browse/{file}/breadcrumb": "get_1_vod_channel_channel_browse_file_breadcrumb",
  "get /1/vod/channel/{channel}/browse/{file}/tree": "get_1_vod_channel_channel_browse_file_tree",
  "get /1/vod/channel/{channel}/callback": "get_1_vod_channel_channel_callback",
  "get /1/vod/channel/{channel}/callback/log": "get_1_vod_channel_channel_callback_log",
  "get /1/vod/channel/{channel}/callback/log/{callbackLog}": "get_1_vod_channel_channel_callback_log_callbackLog",
  "get /1/vod/channel/{channel}/callback/{callback}": "get_1_vod_channel_channel_callback_callback",
  "get /1/vod/channel/{channel}/disk-usage": "get_1_vod_channel_channel_disk_usage",
  "get /1/vod/channel/{channel}/encoding": "get_1_vod_channel_channel_encoding",
  "get /1/vod/channel/{channel}/encoding/{encoding}": "get_1_vod_channel_channel_encoding_encoding",
  "get /1/vod/channel/{channel}/folder": "get_1_vod_channel_channel_folder",
  "get /1/vod/channel/{channel}/folder/root": "get_1_vod_channel_channel_folder_root",
  "get /1/vod/channel/{channel}/folder/{folder}": "get_1_vod_channel_channel_folder_folder",
  "get /1/vod/channel/{channel}/folder/{folder}/playlist": "get_1_vod_channel_channel_folder_folder_playlist",
  "get /1/vod/channel/{channel}/folder/{folder}/user-activity-log": "get_1_vod_channel_channel_folder_folder_user_activity_log",
  "get /1/vod/channel/{channel}/ftp/user": "get_1_vod_channel_channel_ftp_user",
  "get /1/vod/channel/{channel}/ftp/user/{ftpUser}": "get_1_vod_channel_channel_ftp_user_ftpUser",
  "get /1/vod/channel/{channel}/logo": "get_1_vod_channel_channel_logo",
  "get /1/vod/channel/{channel}/logo/{logo}": "get_1_vod_channel_channel_logo_logo",
  "get /1/vod/channel/{channel}/media": "get_1_vod_channel_channel_media",
  "get /1/vod/channel/{channel}/media/{media}": "get_1_vod_channel_channel_media_media",
  "get /1/vod/channel/{channel}/media/{media}/chapter": "get_1_vod_channel_channel_media_media_chapter",
  "get /1/vod/channel/{channel}/media/{media}/chapter/{chapter}": "get_1_vod_channel_channel_media_media_chapter_chapter",
  "get /1/vod/channel/{channel}/media/{media}/cut": "get_1_vod_channel_channel_media_media_cut",
  "get /1/vod/channel/{channel}/media/{media}/playlist": "get_1_vod_channel_channel_media_media_playlist",
  "get /1/vod/channel/{channel}/media/{media}/subtitle": "get_1_vod_channel_channel_media_media_subtitle",
  "get /1/vod/channel/{channel}/media/{media}/subtitle/summarize": "get_1_vod_channel_channel_media_media_subtitle_summarize",
  "get /1/vod/channel/{channel}/media/{media}/subtitle/{subtitle}": "get_1_vod_channel_channel_media_media_subtitle_subtitle",
  "get /1/vod/channel/{channel}/media/{media}/subtitle/{subtitle}/summarize": "get_1_vod_channel_channel_media_media_subtitle_subtitle_summarize",
  "get /1/vod/channel/{channel}/media/{media}/thumbnail": "get_1_vod_channel_channel_media_media_thumbnail",
  "get /1/vod/channel/{channel}/media/{media}/user-activity-log": "get_1_vod_channel_channel_media_media_user_activity_log",
  "get /1/vod/channel/{channel}/player": "get_1_vod_channel_channel_player",
  "get /1/vod/channel/{channel}/player/{player}": "get_1_vod_channel_channel_player_player",
  "get /1/vod/channel/{channel}/player/{player}/ad": "get_1_vod_channel_channel_player_player_ad",
  "get /1/vod/channel/{channel}/player/{player}/ad/{ad}": "get_1_vod_channel_channel_player_player_ad_ad",
  "get /1/vod/channel/{channel}/playlist": "get_1_vod_channel_channel_playlist",
  "get /1/vod/channel/{channel}/playlist/{playlist}": "get_1_vod_channel_channel_playlist_playlist",
  "get /1/vod/channel/{channel}/playlist/{playlist}/browse/{folder?}": "get_1_vod_channel_channel_playlist_playlist_browse_folder",
  "get /1/vod/channel/{channel}/playlist/{playlist}/image": "get_1_vod_channel_channel_playlist_playlist_image",
  "get /1/vod/channel/{channel}/playlist/{playlist}/media": "get_1_vod_channel_channel_playlist_playlist_media",
  "get /1/vod/channel/{channel}/share": "get_1_vod_channel_channel_share",
  "get /1/vod/channel/{channel}/share/{share}": "get_1_vod_channel_channel_share_share",
  "get /1/vod/channel/{channel}/statistics/avg_time": "get_1_vod_channel_channel_statistics_avg_time",
  "get /1/vod/channel/{channel}/statistics/consumption": "get_1_vod_channel_channel_statistics_consumption",
  "get /1/vod/channel/{channel}/statistics/consumption/encodings/histogram": "get_1_vod_channel_channel_statistics_consumption_encodings_histogram",
  "get /1/vod/channel/{channel}/statistics/media": "get_1_vod_channel_channel_statistics_media",
  "get /1/vod/channel/{channel}/statistics/media/{media}/consumption": "get_1_vod_channel_channel_statistics_media_media_consumption",
  "get /1/vod/channel/{channel}/statistics/media/{media}/consumption/encodings/histogram": "get_1_vod_channel_channel_statistics_media_media_consumption_encodings_histogram",
  "get /1/vod/channel/{channel}/statistics/media/{media}/geolocation/clusters": "get_1_vod_channel_channel_statistics_media_media_geolocation_clusters",
  "get /1/vod/channel/{channel}/statistics/media/{media}/geolocation/countries": "get_1_vod_channel_channel_statistics_media_media_geolocation_countries",
  "get /1/vod/channel/{channel}/statistics/media/{media}/technologies/browsers/shares": "get_1_vod_channel_channel_statistics_media_media_technologies_browsers_shares",
  "get /1/vod/channel/{channel}/statistics/media/{media}/technologies/os/shares": "get_1_vod_channel_channel_statistics_media_media_technologies_os_shares",
  "get /1/vod/channel/{channel}/statistics/media/{media}/technologies/playback/shares": "get_1_vod_channel_channel_statistics_media_media_technologies_playback_shares",
  "get /1/vod/channel/{channel}/statistics/media/{media}/technologies/players/shares": "get_1_vod_channel_channel_statistics_media_media_technologies_players_shares",
  "get /1/vod/channel/{channel}/statistics/media/{media}/viewers/encodings/histogram": "get_1_vod_channel_channel_statistics_media_media_viewers_encodings_histogram",
  "get /1/vod/channel/{channel}/statistics/media/{media}/viewers/encodings/shares": "get_1_vod_channel_channel_statistics_media_media_viewers_encodings_shares",
  "get /1/vod/channel/{channel}/statistics/media/{media}/viewing": "get_1_vod_channel_channel_statistics_media_media_viewing",
  "get /1/vod/channel/{channel}/statistics/media/{media}/viewing/encodings/histogram": "get_1_vod_channel_channel_statistics_media_media_viewing_encodings_histogram",
  "get /1/vod/channel/{channel}/statistics/technologies/browsers/shares": "get_1_vod_channel_channel_statistics_technologies_browsers_shares",
  "get /1/vod/channel/{channel}/statistics/technologies/os/shares": "get_1_vod_channel_channel_statistics_technologies_os_shares",
  "get /1/vod/channel/{channel}/statistics/technologies/playback/shares": "get_1_vod_channel_channel_statistics_technologies_playback_shares",
  "get /1/vod/channel/{channel}/statistics/technologies/players/shares": "get_1_vod_channel_channel_statistics_technologies_players_shares",
  "get /1/vod/channel/{channel}/statistics/time_ip": "get_1_vod_channel_channel_statistics_time_ip",
  "get /1/vod/channel/{channel}/statistics/viewers": "get_1_vod_channel_channel_statistics_viewers",
  "get /1/vod/channel/{channel}/statistics/viewers/encodings/histogram": "get_1_vod_channel_channel_statistics_viewers_encodings_histogram",
  "get /1/vod/channel/{channel}/statistics/viewers/encodings/shares": "get_1_vod_channel_channel_statistics_viewers_encodings_shares",
  "get /1/vod/channel/{channel}/statistics/viewers/histogram": "get_1_vod_channel_channel_statistics_viewers_histogram",
  "get /1/vod/channel/{channel}/statistics/viewers/medias": "get_1_vod_channel_channel_statistics_viewers_medias",
  "get /1/vod/channel/{channel}/statistics/viewers/uniques": "get_1_vod_channel_channel_statistics_viewers_uniques",
  "get /1/vod/channel/{channel}/statistics/viewers/uniques/medias": "get_1_vod_channel_channel_statistics_viewers_uniques_medias",
  "get /1/vod/channel/{channel}/statistics/viewing": "get_1_vod_channel_channel_statistics_viewing",
  "get /1/vod/channel/{channel}/statistics/viewing/encodings/histogram": "get_1_vod_channel_channel_statistics_viewing_encodings_histogram",
  "get /1/vod/channel/{channel}/upload": "get_1_vod_channel_channel_upload",
  "get /1/vod/channel/{channel}/user-activity-log": "get_1_vod_channel_channel_user_activity_log",
  "get /1/vod/country": "get_1_vod_country",
  "get /1/vod/encoding/constraint": "get_1_vod_encoding_constraint",
  "get /1/vod/encoding/profile": "get_1_vod_encoding_profile",
  "get /1/vod/language": "get_1_vod_language",
  "get /2/ai/{product_id}/openai/v1/models": "AI/ToolsListModelsV2",
  "get /2/drive/{drive_id}/files/{file_id}/preview": "kDrivePreviewV2",
  "get /2/vod/mixtapes/{mixtape}/media": "VODListMediaInMixtapeV2",
  "patch /1/mail_hostings/{service_mail}/mailboxes/{mailbox}": "Mail_ServicesUpdateAMailbox_patch_1_mail_hostings_mail_hosting_id_mailboxes_mailbox_name",
  "patch /1/mail_hostings/{service_mail}/mailboxes/{mailbox}/signatures/{signature}": "patch_1_mail_hostings_mail_hosting_id_mailboxes_mailbox_name_signatures_signature",
  "patch /1/vod/channel/{channel}/playlist/{playlist}": "patch_1_vod_channel_channel_playlist_playlist",
  "post /1/accounts/{account}/invitations/{invitation}/mailbox/invite": "Core/Resources",
  "post /1/ai/{product_id}/images/generations/photo_maker": "AI/ToolsCustomizingRealisticHumanPhotos",
  "post /1/ai/{product_id}/openai/audio/transcriptions": "AI/ToolsCreateTranscription",
  "post /1/ai/{product_id}/openai/images/generations": "AI/ToolsCreateImage",
  "post /1/mail_hostings/{service_mail}/mailboxes/{mailbox}/signatures/upload": "post_1_mail_hostings_mail_hosting_id_mailboxes_mailbox_name_signatures_upload",
  "post /1/newsletters/{domain}/campaigns/{campaign}/template/{template}": "NewsletterCreateTemplateFromCampaign",
  "post /1/radios/{radio_product_id}/stations/{station_id}/transcoding/add": "post_1_radios_radio_product_id_stations_station_id_transcoding_add",
  "post /1/vod/channel/{channel}/browse/copy": "post_1_vod_channel_channel_browse_copy",
  "post /1/vod/channel/{channel}/browse/export": "post_1_vod_channel_channel_browse_export",
  "post /1/vod/channel/{channel}/browse/move": "post_1_vod_channel_channel_browse_move",
  "post /1/vod/channel/{channel}/browse/trash/{file}/restore": "post_1_vod_channel_channel_browse_trash_file_restore",
  "post /1/vod/channel/{channel}/browse/{file}/copy": "post_1_vod_channel_channel_browse_file_copy",
  "post /1/vod/channel/{channel}/browse/{file}/export": "post_1_vod_channel_channel_browse_file_export",
  "post /1/vod/channel/{channel}/browse/{file}/move": "post_1_vod_channel_channel_browse_file_move",
  "post /1/vod/channel/{channel}/callback": "post_1_vod_channel_channel_callback",
  "post /1/vod/channel/{channel}/encoding": "post_1_vod_channel_channel_encoding",
  "post /1/vod/channel/{channel}/folder": "post_1_vod_channel_channel_folder",
  "post /1/vod/channel/{channel}/folder/{folder}": "post_1_vod_channel_channel_folder_folder",
  "post /1/vod/channel/{channel}/folder/{folder}/encoding": "post_1_vod_channel_channel_folder_folder_encoding",
  "post /1/vod/channel/{channel}/folder/{folder}/encoding/{encoding}": "post_1_vod_channel_channel_folder_folder_encoding_encoding",
  "post /1/vod/channel/{channel}/folder/{folder}/logo/{logo}": "post_1_vod_channel_channel_folder_folder_logo_logo",
  "post /1/vod/channel/{channel}/ftp/user": "post_1_vod_channel_channel_ftp_user",
  "post /1/vod/channel/{channel}/logo": "post_1_vod_channel_channel_logo",
  "post /1/vod/channel/{channel}/logo/detach": "post_1_vod_channel_channel_logo_detach",
  "post /1/vod/channel/{channel}/logo/{logo}/attach": "post_1_vod_channel_channel_logo_logo_attach",
  "post /1/vod/channel/{channel}/media/{media}/chapter": "post_1_vod_channel_channel_media_media_chapter",
  "post /1/vod/channel/{channel}/media/{media}/cut": "post_1_vod_channel_channel_media_media_cut",
  "post /1/vod/channel/{channel}/media/{media}/subtitle": "post_1_vod_channel_channel_media_media_subtitle",
  "post /1/vod/channel/{channel}/media/{media}/subtitle/{language}": "post_1_vod_channel_channel_media_media_subtitle_language",
  "post /1/vod/channel/{channel}/media/{media}/subtitle/{language}/import": "post_1_vod_channel_channel_media_media_subtitle_language_import",
  "post /1/vod/channel/{channel}/media/{media}/subtitle/{subtitle}/summarize": "post_1_vod_channel_channel_media_media_subtitle_subtitle_summarize",
  "post /1/vod/channel/{channel}/media/{media}/subtitle/{subtitle}/translate": "post_1_vod_channel_channel_media_media_subtitle_subtitle_translate",
  "post /1/vod/channel/{channel}/media/{media}/thumbnail": "post_1_vod_channel_channel_media_media_thumbnail",
  "post /1/vod/channel/{channel}/media/{media}/thumbstrip": "post_1_vod_channel_channel_media_media_thumbstrip",
  "post /1/vod/channel/{channel}/media/{media}/waveform": "post_1_vod_channel_channel_media_media_waveform",
  "post /1/vod/channel/{channel}/player": "post_1_vod_channel_channel_player",
  "post /1/vod/channel/{channel}/player/{player}/ad": "post_1_vod_channel_channel_player_player_ad",
  "post /1/vod/channel/{channel}/player/{player}/copy": "post_1_vod_channel_channel_player_player_copy",
  "post /1/vod/channel/{channel}/playlist": "post_1_vod_channel_channel_playlist",
  "post /1/vod/channel/{channel}/playlist/attach": "post_1_vod_channel_channel_playlist_attach",
  "post /1/vod/channel/{channel}/playlist/{playlist}/attach": "post_1_vod_channel_channel_playlist_playlist_attach",
  "post /1/vod/channel/{channel}/playlist/{playlist}/copy": "post_1_vod_channel_channel_playlist_playlist_copy",
  "post /1/vod/channel/{channel}/playlist/{playlist}/media/move/after": "post_1_vod_channel_channel_playlist_playlist_media_move_after",
  "post /1/vod/channel/{channel}/playlist/{playlist}/media/move/before": "post_1_vod_channel_channel_playlist_playlist_media_move_before",
  "post /1/vod/channel/{channel}/playlist/{playlist}/media/move/down": "post_1_vod_channel_channel_playlist_playlist_media_move_down",
  "post /1/vod/channel/{channel}/playlist/{playlist}/media/move/up": "post_1_vod_channel_channel_playlist_playlist_media_move_up",
  "post /1/vod/channel/{channel}/share": "post_1_vod_channel_channel_share",
  "post /1/vod/channel/{channel}/share/{share}/token": "post_1_vod_channel_channel_share_share_token",
  "post /1/vod/channel/{channel}/upload": "post_1_vod_channel_channel_upload",
  "post /2/ai/{product_id}/cohere/v2/rerank": "AI/ToolsCreateRerankingsV2",
  "post /2/ai/{product_id}/openai/v1/chat/completions": "AI/ToolsCreateChatCompletionV2",
  "post /2/ai/{product_id}/openai/v1/completions": "AI/ToolsCreateCompletionV2",
  "post /2/ai/{product_id}/openai/v1/embeddings": "AI/ToolsCreateEmbeddingsV2",
  "post /2/vod/channels/{channel}/services": "post_2_vod_channels_channel_services",
  "post /2/vod/shares/{share}/token": "VODCreatesANewTokenV2",
  "put /1/radios/{radio_product_id}/stations/{station_id}/autodj/playlists/{playlist_id}/attach_media": "put_1_radios_radio_product_id_stations_station_id_autodj_playlists_playlist_id_attach_media",
  "put /1/vod/channel/{channel}": "put_1_vod_channel_channel",
  "put /1/vod/channel/{channel}/browse/update": "put_1_vod_channel_channel_browse_update",
  "put /1/vod/channel/{channel}/browse/{file}": "put_1_vod_channel_channel_browse_file",
  "put /1/vod/channel/{channel}/callback": "put_1_vod_channel_channel_callback",
  "put /1/vod/channel/{channel}/callback/{callback}": "put_1_vod_channel_channel_callback_callback",
  "put /1/vod/channel/{channel}/encoding/{encoding}": "put_1_vod_channel_channel_encoding_encoding",
  "put /1/vod/channel/{channel}/folder/{folder}": "put_1_vod_channel_channel_folder_folder",
  "put /1/vod/channel/{channel}/ftp/user/{ftpUser}": "put_1_vod_channel_channel_ftp_user_ftpUser",
  "put /1/vod/channel/{channel}/logo/{logo}": "put_1_vod_channel_channel_logo_logo",
  "put /1/vod/channel/{channel}/media": "put_1_vod_channel_channel_media",
  "put /1/vod/channel/{channel}/media/{media}": "put_1_vod_channel_channel_media_media",
  "put /1/vod/channel/{channel}/media/{media}/chapter": "put_1_vod_channel_channel_media_media_chapter",
  "put /1/vod/channel/{channel}/media/{media}/chapter/{chapter}": "put_1_vod_channel_channel_media_media_chapter_chapter",
  "put /1/vod/channel/{channel}/media/{media}/subtitle": "put_1_vod_channel_channel_media_media_subtitle",
  "put /1/vod/channel/{channel}/media/{media}/subtitle/{subtitle}": "put_1_vod_channel_channel_media_media_subtitle_subtitle",
  "put /1/vod/channel/{channel}/media/{media}/subtitle/{subtitle}/default": "put_1_vod_channel_channel_media_media_subtitle_subtitle_default",
  "put /1/vod/channel/{channel}/player/{player}": "put_1_vod_channel_channel_player_player",
  "put /1/vod/channel/{channel}/player/{player}/ad/{ad}": "put_1_vod_channel_channel_player_player_ad_ad",
  "put /1/vod/channel/{channel}/playlist/{playlist}": "put_1_vod_channel_channel_playlist_playlist",
  "put /1/vod/channel/{channel}/share/{share}": "put_1_vod_channel_channel_share_share",
  "put /1/vod/channel/{channel}/user-activity-log": "put_1_vod_channel_channel_user_activity_log"
};

// Former path parameter names accepted by callers of these published SDK operations.
export const publishedPathParameterAliases: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "Mail/ServicesAddAMailbox": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesAddNewTarget": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesCreateASignatureForAllUsers": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesCreateATemplate": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesCreateRedirection": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesCreateSignature": {
    "service_mail": "mail_hosting_id",
    "mailbox": "mailbox_name"
  },
  "Mail/ServicesDelete": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesDeleteASignature": {
    "service_mail": "mail_hosting_id",
    "mailbox": "mailbox_name"
  },
  "Mail/ServicesDeleteAnInvitation": {
    "service_mail": "mail_hosting_id",
    "mailbox": "mailbox_name",
    "invitation_webmail": "key"
  },
  "Mail/ServicesDeleteRedirection": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesEnableRedirection": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesGetAllTargets": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesListAllSignatures": {
    "service_mail": "mail_hosting_id",
    "mailbox": "mailbox_name"
  },
  "Mail/ServicesListAllTemplates": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesListOfAccessesForAnAccountAndAUser": {
    "account": "account_id"
  },
  "Mail/ServicesListOfTeamAccessesForATeam": {
    "account": "account_id"
  },
  "Mail/ServicesListPreferences": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesListRedirections": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesListTemplates": {
    "service_mail": "mail_hosting_id",
    "mailbox": "mailbox_name"
  },
  "Mail/ServicesResendConfirmationEmail": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesSendConfirmationRequest": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesSetDefaultSignature": {
    "service_mail": "mail_hosting_id",
    "mailbox": "mailbox_name"
  },
  "Mail/ServicesShowASignature": {
    "service_mail": "mail_hosting_id",
    "mailbox": "mailbox_name"
  },
  "Mail/ServicesShowASignatureTemplate": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesShowDefault": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesShowDetails": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesShowOneTemplate": {
    "service_mail": "mail_hosting_id",
    "mailbox": "mailbox_name"
  },
  "Mail/ServicesUpdate": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesUpdateAMailbox": {
    "service_mail": "mail_hosting_id",
    "mailbox": "mailbox_name"
  },
  "Mail/ServicesUpdatePreferences": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesUpdateRedirection": {
    "service_mail": "mail_hosting_id"
  },
  "Mail/ServicesUploadImage": {
    "service_mail": "mail_hosting_id"
  },
  "Mail_ServicesUpdateAMailbox_patch_1_mail_hostings_mail_hosting_id_mailboxes_mailbox_name": {
    "service_mail": "mail_hosting_id",
    "mailbox": "mailbox_name"
  },
  "patch_1_mail_hostings_mail_hosting_id_mailboxes_mailbox_name_signatures_signature": {
    "service_mail": "mail_hosting_id",
    "mailbox": "mailbox_name"
  },
  "post_1_mail_hostings_mail_hosting_id_mailboxes_mailbox_name_signatures_upload": {
    "service_mail": "mail_hosting_id",
    "mailbox": "mailbox_name"
  }
};
