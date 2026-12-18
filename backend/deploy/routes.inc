location ~ ^/api/(tongue|summary|intake(/(status|photo|stream))?)$ {
    limit_req zone=playground_post burst=8 nodelay;
    limit_req zone=playground_voice burst=6 nodelay;
    limit_req_status 429;
    client_max_body_size 2m;
    proxy_read_timeout 130s;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    proxy_pass http://127.0.0.1:8128;
}
